import type { AssistantState, MachineEvent } from "../types/assistant";

/**
 * Deterministic finite state machine. Every legal move is listed here; an event that has no entry for the
 * current state is ignored, so the UI can never land in an impossible state.
 */
const TABLE: Record<AssistantState, Partial<Record<MachineEvent["type"], AssistantState>>> = {
  IDLE: { START_LISTEN: "LISTENING", SUBMIT: "THINKING", EXECUTE: "EXECUTING", FAIL: "ERROR", RESET: "IDLE" },
  LISTENING: { STOP_LISTEN: "IDLE", ABORT: "IDLE", SUBMIT: "THINKING", EXECUTE: "EXECUTING", FAIL: "ERROR", RESET: "IDLE" },
  THINKING: { FIRST_TOKEN: "STREAMING", DONE: "IDLE", ABORT: "IDLE", FAIL: "ERROR", RESET: "IDLE" },
  STREAMING: { DONE: "IDLE", ABORT: "IDLE", FAIL: "ERROR", RESET: "IDLE" },
  EXECUTING: { DONE: "IDLE", ABORT: "IDLE", FAIL: "ERROR", RESET: "IDLE" },
  ERROR: { START_LISTEN: "LISTENING", SUBMIT: "THINKING", EXECUTE: "EXECUTING", STOP_LISTEN: "IDLE", RESET: "IDLE" }
};

export function transition(state: AssistantState, event: MachineEvent): AssistantState {
  return TABLE[state][event.type] ?? state;
}

export function machineReducer(state: AssistantState, event: MachineEvent): AssistantState {
  return transition(state, event);
}

export function isBusy(state: AssistantState): boolean {
  return state === "THINKING" || state === "STREAMING" || state === "EXECUTING";
}

export const STATE_LABEL: Record<AssistantState, string> = {
  IDLE: "READY",
  LISTENING: "LISTENING",
  THINKING: "THINKING…",
  STREAMING: "STREAMING",
  EXECUTING: "EXECUTING",
  ERROR: "FAULT"
};
