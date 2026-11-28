package auth

import (
	"context"
	"errors"
	"sync/atomic"
	"testing"

	"agy-gateway/internal/config"
)

// TestEnsurePlans_ReadsOncePerProcess pins S5: the expensive plan read must happen at most once, so a
// caller that lists repeatedly does not pay ~1.9 s each time.
func TestEnsurePlans_ReadsOncePerProcess(t *testing.T) {
	mgr := NewManager(config.DefaultConfig(), nil)
	mgr.SetAccountsForTest([]Account{{ID: "a1", Email: "a@example.com", Status: StatusHealthy, Enabled: true}})

	calls := 0
	mgr.agyAuthForTest = func(context.Context, []string) ([]byte, error) {
		calls++
		return []byte(`{"data":{"accounts":[{"id":"a1","plan":"Pro"}]}}`), nil
	}

	for i := 0; i < 3; i++ {
		if err := mgr.EnsurePlans(context.Background()); err != nil {
			t.Fatalf("call %d: unexpected error: %v", i, err)
		}
	}
	if calls != 1 {
		t.Errorf("expected exactly 1 plan read, got %d", calls)
	}
	if got := mgr.planLabelFor("a1"); got != "Pro" {
		t.Errorf("plan label = %q, want Pro", got)
	}
}

// TestEnsurePlans_FailedReadIsNotRetried pins the cost guard: an unreachable vault must not make every
// listing pay a second-long subprocess timeout.
func TestEnsurePlans_FailedReadIsNotRetried(t *testing.T) {
	mgr := NewManager(config.DefaultConfig(), nil)
	mgr.SetAccountsForTest([]Account{{ID: "a1", Status: StatusHealthy, Enabled: true}})

	calls := 0
	mgr.agyAuthForTest = func(context.Context, []string) ([]byte, error) {
		calls++
		return nil, errors.New("vault down")
	}

	if err := mgr.EnsurePlans(context.Background()); err == nil {
		t.Fatal("expected the first attempt to report the failure")
	}
	if err := mgr.EnsurePlans(context.Background()); err != nil {
		t.Errorf("second call must be a silent no-op, got %v", err)
	}
	if calls != 1 {
		t.Errorf("expected exactly 1 attempt, got %d", calls)
	}
	if got := mgr.planLabelFor("a1"); got != "Unknown" {
		t.Errorf("unread plan must render Unknown, got %q", got)
	}
}

// TestEnsurePlans_ConcurrentCallersReadOnce pins idempotency under the poller/CLI race.
func TestEnsurePlans_ConcurrentCallersReadOnce(t *testing.T) {
	mgr := NewManager(config.DefaultConfig(), nil)
	mgr.SetAccountsForTest([]Account{{ID: "a1", Status: StatusHealthy, Enabled: true}})

	var calls int32
	entered := make(chan struct{})
	release := make(chan struct{})
	mgr.agyAuthForTest = func(context.Context, []string) ([]byte, error) {
		atomic.AddInt32(&calls, 1)
		close(entered)
		<-release
		return []byte(`{"data":{"accounts":[{"id":"a1","plan":"Pro"}]}}`), nil
	}

	// Start one caller and wait until it is inside the subprocess, so the remaining callers really do
	// race against an in-flight read rather than arriving after it finished.
	first := make(chan struct{})
	go func() { _ = mgr.EnsurePlans(context.Background()); close(first) }()
	<-entered

	done := make(chan struct{}, 8)
	for i := 0; i < 8; i++ {
		go func() { _ = mgr.EnsurePlans(context.Background()); done <- struct{}{} }()
	}
	close(release)
	<-first
	for i := 0; i < 8; i++ {
		<-done
	}
	if got := atomic.LoadInt32(&calls); got != 1 {
		t.Errorf("expected exactly 1 plan read across concurrent callers, got %d", got)
	}
}
