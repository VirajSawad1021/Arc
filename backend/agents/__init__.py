from .study_agent import StudyAgent
from .flow_agent import FlowAgent
from .wellness_agent import WellnessAgent
from .opportunity_agent import OpportunityAgent
from .research_agent import ResearchAgent
from .skill_agent import SkillAgent
from .match_agent import MatchAgent
from .goal_agent import GoalAgent
from .base import BaseAgent, AgentResult

__all__ = [
    "StudyAgent",
    "FlowAgent",
    "WellnessAgent",
    "OpportunityAgent",
    "ResearchAgent",
    "SkillAgent",
    "MatchAgent",
    "GoalAgent",
    "BaseAgent",
    "AgentResult",
]

# Singleton instances used by the orchestrator and routers
AGENTS: dict[str, BaseAgent] = {
    "study_agent":       StudyAgent(),
    "flow_agent":        FlowAgent(),
    "wellness_agent":    WellnessAgent(),
    "opportunity_agent": OpportunityAgent(),
    "research_agent":    ResearchAgent(),
    "skill_agent":       SkillAgent(),
    "match_agent":       MatchAgent(),
    "goal_agent":        GoalAgent(),
}
