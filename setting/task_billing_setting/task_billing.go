package task_billing_setting

import (
	"strings"

	"github.com/QuantumNous/new-api/setting/config"
)

const (
	ModePerCall   = "per_call"
	ModePerSecond = "per_second"
)

// TaskBillingSetting is managed by config.GlobalConfig.Register.
// DB key: task_billing_setting.mode  e.g. {"videos":"per_call","sora-2":"per_second"}
type TaskBillingSetting struct {
	Mode map[string]string `json:"mode"`
}

var taskBillingSetting = TaskBillingSetting{
	Mode: make(map[string]string),
}

func init() {
	config.GlobalConfig.Register("task_billing_setting", &taskBillingSetting)
}

// GetMode returns the configured billing mode for a model (empty if unset).
func GetMode(model string) string {
	if model == "" {
		return ""
	}
	if mode, ok := taskBillingSetting.Mode[model]; ok {
		return strings.ToLower(strings.TrimSpace(mode))
	}
	return ""
}

// ResolveMode returns per_call / per_second after applying defaults.
// Unconfigured models default to per_second (multiply by duration ratios).
func ResolveMode(model string) string {
	mode := GetMode(model)
	switch mode {
	case ModePerCall, ModePerSecond:
		return mode
	default:
		return ModePerSecond
	}
}

// IsPerCall reports whether the model should be billed once per task.
func IsPerCall(model string) bool {
	return ResolveMode(model) == ModePerCall
}
