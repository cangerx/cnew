package task_billing_setting

import "testing"

func TestResolveModeDefaultsToPerSecond(t *testing.T) {
	taskBillingSetting.Mode = map[string]string{}
	if got := ResolveMode("unknown-model"); got != ModePerSecond {
		t.Fatalf("expected default per_second, got %s", got)
	}
}

func TestIsPerCallUsesConfiguredMode(t *testing.T) {
	taskBillingSetting.Mode = map[string]string{
		"videos":                         ModePerCall,
		"sora-2":                         ModePerSecond,
		"grok-imagine-video-1.5-preview": ModePerCall,
	}
	if !IsPerCall("videos") {
		t.Fatal("videos should be per_call")
	}
	if IsPerCall("sora-2") {
		t.Fatal("sora-2 should be per_second")
	}
	if !IsPerCall("grok-imagine-video-1.5-preview") {
		t.Fatal("grok-imagine-video-1.5-preview should be per_call")
	}
}
