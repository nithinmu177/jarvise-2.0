"""
planner.py — Jarvies Task Planner
Breaks complex user requests into ordered, atomic steps that the executor can run.
"""

import json
import re
from typing import List, Dict, Optional
from utils.logger import log


# ── Task Step Model ────────────────────────────────────────────────────────────

class TaskStep:
    def __init__(self, step_id: int, action: str, params: Dict, description: str):
        self.step_id = step_id
        self.action = action          # e.g. 'open_app', 'speak', 'run_code', etc.
        self.params = params
        self.description = description
        self.status = "pending"       # pending | running | done | failed
        self.result = None
        self.error = None

    def to_dict(self) -> Dict:
        return {
            "step_id": self.step_id,
            "action": self.action,
            "params": self.params,
            "description": self.description,
            "status": self.status,
            "result": self.result,
            "error": self.error,
        }


class TaskPlan:
    def __init__(self, goal: str, steps: List[TaskStep]):
        self.goal = goal
        self.steps = steps
        self.current_step = 0

    def next_step(self) -> Optional[TaskStep]:
        if self.current_step < len(self.steps):
            step = self.steps[self.current_step]
            self.current_step += 1
            return step
        return None

    def is_complete(self) -> bool:
        return self.current_step >= len(self.steps)

    def to_dict(self) -> Dict:
        return {
            "goal": self.goal,
            "total_steps": len(self.steps),
            "current_step": self.current_step,
            "steps": [s.to_dict() for s in self.steps],
        }


# ── Planner Engine ─────────────────────────────────────────────────────────────

class TaskPlanner:
    """
    Converts natural language intent into a structured TaskPlan.
    Uses rule-based matching for simple commands + LLM for complex tasks.
    """

    # Simple rule-based intent → action map
    INTENT_RULES = [
        # Voice output
        (r"\b(say|tell me|speak|announce)\b", "speak"),
        # System
        (r"\b(open|launch|start)\b.*\b(chrome|browser|edge|firefox|whatsapp|notepad|calculator|settings|camera|calendar|spotify|vscode|vs code|terminal|cmd|powershell|paint|task manager|explorer|file explorer)\b", "open_app"),
        (r"\b(close|kill|quit|exit)\b", "close_app"),
        (r"\b(volume|mute|unmute|louder|quieter)\b", "system_volume"),
        (r"\b(screenshot|capture screen)\b", "take_screenshot"),
        (r"\b(read|scan)\b.*\b(screen|page)\b|\bwhat is on my screen\b", "read_screen"),
        (r"\b(analyze|analyse|explain)\b.*\b(screen|page)\b", "analyze_screen"),
        (r"\b(mouse|click|right click|double click|scroll)\b", "mouse_control"),
        (r"\b(type|write|press|hotkey)\b", "keyboard_control"),
        (r"\bwhatsapp\b.*\b(send|message|draft|open)\b", "whatsapp_draft"),
        (r"\bconfirm send\b", "confirm_send"),
        (r"\b(hacker|firewall|virus|malware|defender|security|block attacker)\b", "security_report"),
        (r"\b(shutdown|restart|sleep|hibernate)\b", "system_power"),
        # Files
        (r"\b(create|make|new)\b.*(file|folder|directory)", "create_file"),
        (r"\b(delete|remove|trash)\b.*(file|folder)", "delete_file"),
        (r"\b(find|search|locate)\b.*(file|folder|document)", "search_file"),
        (r"\b(open|read|show)\b.*(file|document|txt|pdf)", "open_file"),
        # Code
        (r"\b(write|generate|create)\b.*(code|script|program|function)", "generate_code"),
        (r"\b(run|execute|test)\b.*(code|script|file)", "run_code"),
        # Web
        (r"\b(search|google|look up|find|who is|what is|where is|when did|tell me about|news|info on)\b", "web_search"),
        (r"\b(open|go to|visit|browse)\b.*(website|url|http|www)", "open_browser"),
        # Info
        (r"\b(time|date|day|today)\b", "get_time"),
        (r"\b(weather)\b", "get_weather"),
        (r"\b(battery|cpu|ram|memory|disk)\b", "system_info"),
    ]

    def __init__(self, llm_planner=None):
        self._llm = llm_planner   # Optional LLM for complex decomposition

    def plan(self, user_input: str, context: Optional[List[Dict]] = None) -> TaskPlan:
        """Main entry — returns a TaskPlan from natural language input."""
        user_input_lower = user_input.lower().strip()

        # Try rule-based first (fast path)
        simple_plan = self._rule_based_plan(user_input, user_input_lower)
        if simple_plan:
            log.info(f"[Planner] Rule-based plan: {simple_plan.goal}")
            return simple_plan

        # Fallback: LLM-based decomposition
        if self._llm:
            return self._llm_plan(user_input, context)

        # Ultimate fallback: single conversational response
        return TaskPlan(
            goal=user_input,
            steps=[
                TaskStep(1, "llm_chat", {"prompt": user_input}, "Generate AI response"),
                TaskStep(2, "speak", {"text": "__llm_result__"}, "Speak the response"),
            ],
        )

    def _rule_based_plan(self, original: str, lower: str) -> Optional[TaskPlan]:
        """Match simple single-intent commands."""
        for pattern, action in self.INTENT_RULES:
            if re.search(pattern, lower):
                steps = self._build_steps_for_action(action, original)
                if steps:
                    return TaskPlan(goal=original, steps=steps)
        return None

    def _build_steps_for_action(self, action: str, text: str) -> List[TaskStep]:
        """Build step list for a matched action."""
        steps_map = {
            "speak": [
                TaskStep(1, "llm_chat", {"prompt": text}, "Generate response"),
                TaskStep(2, "speak", {"text": "__llm_result__"}, "Speak response"),
            ],
            "open_app": [
                TaskStep(1, "open_app", {"query": text}, "Open application"),
                TaskStep(2, "speak", {"text": "Opening that for you now."}, "Confirm"),
            ],
            "close_app": [
                TaskStep(1, "close_app", {"query": text}, "Close application"),
                TaskStep(2, "speak", {"text": "Done, application closed."}, "Confirm"),
            ],
            "take_screenshot": [
                TaskStep(1, "take_screenshot", {}, "Capture screen"),
                TaskStep(2, "speak", {"text": "Screenshot saved."}, "Confirm"),
            ],
            "read_screen": [
                TaskStep(1, "read_screen", {"query": text}, "Read screen text"),
                TaskStep(2, "speak", {"text": "__result__"}, "Report screen text"),
            ],
            "analyze_screen": [
                TaskStep(1, "analyze_screen", {"query": text}, "Analyze current screen"),
                TaskStep(2, "speak", {"text": "__result__"}, "Explain screen"),
            ],
            "mouse_control": [
                TaskStep(1, "mouse_control", {"query": text}, "Control mouse"),
                TaskStep(2, "speak", {"text": "__result__"}, "Confirm mouse action"),
            ],
            "keyboard_control": [
                TaskStep(1, "keyboard_control", {"query": text}, "Control keyboard"),
                TaskStep(2, "speak", {"text": "__result__"}, "Confirm keyboard action"),
            ],
            "whatsapp_draft": [
                TaskStep(1, "whatsapp_draft", {"query": text}, "Open WhatsApp and draft message"),
                TaskStep(2, "speak", {"text": "__result__"}, "Ask before sending"),
            ],
            "confirm_send": [
                TaskStep(1, "confirm_send", {"query": text}, "Send approved message"),
                TaskStep(2, "speak", {"text": "__result__"}, "Confirm send"),
            ],
            "security_report": [
                TaskStep(1, "security_report", {"query": text}, "Check defensive security status"),
                TaskStep(2, "speak", {"text": "__result__"}, "Report security status"),
            ],
            "create_file": [
                TaskStep(1, "create_file", {"query": text}, "Create file or folder"),
                TaskStep(2, "speak", {"text": "File created successfully."}, "Confirm"),
            ],
            "search_file": [
                TaskStep(1, "search_file", {"query": text}, "Search filesystem"),
                TaskStep(2, "speak", {"text": "__result__"}, "Report results"),
            ],
            "generate_code": [
                TaskStep(1, "llm_chat", {"prompt": text, "mode": "code"}, "Generate code"),
                TaskStep(2, "speak", {"text": "Here is the code I generated."}, "Confirm"),
            ],
            "run_code": [
                TaskStep(1, "run_code", {"query": text}, "Execute code"),
                TaskStep(2, "speak", {"text": "__result__"}, "Report output"),
            ],
            "web_search": [
                TaskStep(1, "web_search", {"query": text}, "Search the web"),
                TaskStep(2, "speak", {"text": "__result__"}, "Report results"),
            ],
            "get_time": [
                TaskStep(1, "get_time", {}, "Get current time"),
                TaskStep(2, "speak", {"text": "__result__"}, "Speak time"),
            ],
            "system_info": [
                TaskStep(1, "system_info", {}, "Gather system info"),
                TaskStep(2, "speak", {"text": "__result__"}, "Report info"),
            ],
        }
        return steps_map.get(action, [])

    def _llm_plan(self, user_input: str, context: Optional[List[Dict]]) -> TaskPlan:
        """Use LLM to decompose complex multi-step tasks."""
        try:
            log.info("[Planner] Using LLM for complex task decomposition.")
            # Simplified — real impl would call GPT-4 with a structured prompt
            steps = [
                TaskStep(1, "llm_chat", {"prompt": user_input}, "AI reasoning"),
                TaskStep(2, "speak", {"text": "__llm_result__"}, "Respond"),
            ]
            return TaskPlan(goal=user_input, steps=steps)
        except Exception as e:
            log.error(f"[Planner] LLM plan error: {e}")
            return TaskPlan(goal=user_input, steps=[
                TaskStep(1, "speak", {"text": "I had trouble planning that task."}, "Error"),
            ])
