"""
executor.py — Jarvies Execution Engine
Runs TaskPlan steps by dispatching to the correct module.
Handles retries, self-correction, and result chaining.
"""

import asyncio
from typing import Dict, Any, Optional, Callable
from utils.logger import log
from brain.planner import TaskPlan, TaskStep


class ExecutionEngine:
    """
    Executes a TaskPlan step by step.
    Each action maps to a handler function.
    Results are chained: '__llm_result__' / '__result__' substitution.
    """

    MAX_RETRIES = 2

    def __init__(self):
        self._handlers: Dict[str, Callable] = {}
        self._broadcast: Optional[Callable] = None  # WebSocket broadcast fn
        self._register_handlers()

    def set_broadcast(self, fn: Callable):
        """Set the WebSocket broadcast function for live UI updates."""
        self._broadcast = fn

    def _register_handlers(self):
        """Register all available action handlers."""
        from modules.voice_output import speak
        from modules.system_control import (
            open_app, close_app, take_screenshot,
            get_time, get_system_info, system_power,
        )
        from modules.file_ops import create_file, delete_file, search_files, open_file
        from modules.code_engine import generate_code, run_code_snippet
        from modules.data_analysis import web_search
        from modules.desktop_control import (
            analyze_screen, confirm_send, keyboard_control, mouse_control,
            open_whatsapp_draft, read_screen, security_report,
        )

        self._handlers = {
            "speak": self._wrap(speak, "text"),
            "open_app": self._wrap(open_app, "query"),
            "close_app": self._wrap(close_app, "query"),
            "take_screenshot": self._wrap(take_screenshot),
            "get_time": self._wrap(get_time),
            "system_info": self._wrap(get_system_info),
            "system_power": self._wrap(system_power, "query"),
            "create_file": self._wrap(create_file, "query"),
            "delete_file": self._wrap(delete_file, "query"),
            "search_file": self._wrap(search_files, "query"),
            "open_file": self._wrap(open_file, "query"),
            "generate_code": self._wrap(generate_code, "prompt"),
            "run_code": self._wrap(run_code_snippet, "query"),
            "web_search": self._wrap(web_search, "query"),
            "read_screen": self._wrap(read_screen, "query"),
            "analyze_screen": self._wrap(analyze_screen, "query"),
            "mouse_control": self._wrap(mouse_control, "query"),
            "keyboard_control": self._wrap(keyboard_control, "query"),
            "whatsapp_draft": self._wrap(open_whatsapp_draft, "query"),
            "confirm_send": self._wrap(confirm_send, "query"),
            "security_report": self._wrap(security_report, "query"),
            "llm_chat": self._llm_handler,
        }

    def _wrap(self, fn: Callable, param_key: str = None):
        """Wrap a sync function as an async handler."""
        async def handler(params: Dict, context: Dict) -> Any:
            try:
                if param_key:
                    arg = params.get(param_key, "")
                    # Resolve chained results
                    if isinstance(arg, str) and arg.startswith("__") and arg.endswith("__"):
                        arg = context.get(arg.strip("_"), arg)
                    if asyncio.iscoroutinefunction(fn):
                        return await fn(arg)
                    return fn(arg)
                else:
                    if asyncio.iscoroutinefunction(fn):
                        return await fn()
                    return fn()
            except Exception as e:
                log.error(f"Handler error for {fn.__name__}: {e}")
                raise
        return handler

    async def _llm_handler(self, params: Dict, context: Dict) -> str:
        from brain.decision import get_decision_engine
        from brain.memory import get_memory
        engine = get_decision_engine()
        memory = get_memory()
        prompt = params.get("prompt", "")
        mode = params.get("mode", "chat")
        llm_context = memory.get_messages_for_llm()
        result = await engine.think(prompt, llm_context, mode)
        return result

    async def execute(self, plan: TaskPlan, on_step_update: Optional[Callable] = None) -> Dict:
        """Execute all steps in a TaskPlan and return final result."""
        results = {}
        last_result = ""
        best_result = ""  # Best non-empty, non-speak result

        log.info(f"[Executor] Starting plan: {plan.goal} ({len(plan.steps)} steps)")

        for step in plan.steps:
            step.status = "running"
            await self._broadcast_step(step, plan)

            # Resolve template references in params
            resolved_params = self._resolve_params(step.params, results, last_result)
            step.params = resolved_params

            # Execute with retries
            for attempt in range(self.MAX_RETRIES + 1):
                try:
                    handler = self._handlers.get(step.action)
                    if not handler:
                        raise NotImplementedError(f"No handler for action: {step.action}")

                    result = await handler(step.params, results)
                    step.result = result
                    step.status = "done"

                    # Only update last_result if we got something meaningful
                    if result is not None and str(result).strip():
                        last_result = str(result)
                        results[f"step_{step.step_id}"] = last_result
                        results["llm_result"] = last_result
                        results["result"] = last_result
                        # Track best result (skip speak confirmations)
                        if step.action != "speak" or not best_result:
                            best_result = last_result

                    log.info(f"[Executor] Step {step.step_id} '{step.action}' done.")
                    break

                except Exception as e:
                    log.warning(f"[Executor] Step {step.step_id} attempt {attempt+1} failed: {e}")
                    if attempt == self.MAX_RETRIES:
                        step.status = "failed"
                        step.error = str(e)
                        log.error(f"[Executor] Step {step.step_id} FAILED after retries.")
                    else:
                        await asyncio.sleep(0.5)

            await self._broadcast_step(step, plan)

            if on_step_update:
                await on_step_update(step)

        final = best_result or last_result
        log.info(f"[Executor] Plan complete: {plan.goal}")
        return {"goal": plan.goal, "result": final, "steps": [s.to_dict() for s in plan.steps]}

    def _resolve_params(self, params: Dict, results: Dict, last: str) -> Dict:
        """Replace __llm_result__ and __result__ with actual values."""
        resolved = {}
        for k, v in params.items():
            if isinstance(v, str):
                v = v.replace("__llm_result__", results.get("llm_result", last))
                v = v.replace("__result__", results.get("result", last))
            resolved[k] = v
        return resolved

    async def _broadcast_step(self, step: TaskStep, plan: TaskPlan):
        if self._broadcast:
            try:
                await self._broadcast({
                    "type": "task_update",
                    "step": step.to_dict(),
                    "plan_goal": plan.goal,
                })
            except Exception:
                pass


# Singleton
_executor: Optional[ExecutionEngine] = None

def get_executor() -> ExecutionEngine:
    global _executor
    if _executor is None:
        _executor = ExecutionEngine()
    return _executor
