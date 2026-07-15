package sora

import (
	"testing"

	"github.com/QuantumNous/new-api/model"
)

func TestParseTaskResultNestedFailure(t *testing.T) {
	a := &TaskAdaptor{}
	body := []byte(`{
		"status":"FAILURE",
		"progress":"100%",
		"fail_reason":"grok-imagine-video-1.5-preview requires an input image",
		"data":{
			"status":"failed",
			"error":{"code":"video_generation_failed","message":"requires an input image"}
		}
	}`)
	info, err := a.ParseTaskResult(body)
	if err != nil {
		t.Fatalf("unexpected err: %v", err)
	}
	if info.Status != model.TaskStatusFailure {
		t.Fatalf("status=%s want FAILURE", info.Status)
	}
	if info.Reason == "" {
		t.Fatal("expected fail reason")
	}
}

func TestParseTaskResultOpenAIFailed(t *testing.T) {
	a := &TaskAdaptor{}
	body := []byte(`{
		"id":"task_x",
		"object":"video",
		"status":"failed",
		"progress":1,
		"error":{"code":"video_generation_failed","message":"requires an input image"}
	}`)
	info, err := a.ParseTaskResult(body)
	if err != nil {
		t.Fatalf("unexpected err: %v", err)
	}
	if info.Status != model.TaskStatusFailure {
		t.Fatalf("status=%s want FAILURE", info.Status)
	}
	if info.Reason != "requires an input image" {
		t.Fatalf("reason=%q", info.Reason)
	}
}

func TestParseTaskResultSuccessEnvelope(t *testing.T) {
	a := &TaskAdaptor{}
	body := []byte(`{
		"code":"success",
		"data":{
			"status":"SUCCESS",
			"progress":"100%",
			"fail_reason":""
		}
	}`)
	info, err := a.ParseTaskResult(body)
	if err != nil {
		t.Fatalf("unexpected err: %v", err)
	}
	if info.Status != model.TaskStatusSuccess {
		t.Fatalf("status=%s want SUCCESS", info.Status)
	}
}
