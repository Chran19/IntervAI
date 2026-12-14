"""Algorithmic prerequisite roadmap builder adapted from CareerTwin's skill taxonomy."""
from __future__ import annotations

from dataclasses import dataclass, field
from urllib.parse import quote_plus


@dataclass(frozen=True, slots=True)
class SkillNode:
    name: str
    category: str
    difficulty: int
    prerequisites: tuple[str, ...] = ()
    hours: int = 20
    aliases: tuple[str, ...] = ()


SKILL_TAXONOMY: dict[str, SkillNode] = {
    "python": SkillNode("Python", "programming", 2, (), 30, ("python", "py")),
    "java": SkillNode("Java", "programming", 3, (), 40, ("java", "jdk")),
    "javascript": SkillNode("JavaScript", "programming", 2, (), 30, ("javascript", "js")),
    "typescript": SkillNode("TypeScript", "programming", 3, ("javascript",), 20, ("typescript", "ts")),
    "sql": SkillNode("SQL & Indexing", "data", 2, (), 25, ("sql", "mysql", "postgresql", "index", "indexing", "query")),
    "redis": SkillNode("Redis Caching", "data", 3, ("sql",), 15, ("redis", "caching", "cache", "rdb", "aof", "lru")),
    "fastapi": SkillNode("FastAPI", "backend", 3, ("python",), 20, ("fastapi", "asgi", "pydantic")),
    "rest": SkillNode("REST APIs & Auth", "backend", 3, (), 20, ("rest", "api", "jwt", "auth", "authentication")),
    "react": SkillNode("React & Hooks", "frontend", 3, ("javascript",), 30, ("react", "hooks", "nextjs", "next.js")),
    "docker": SkillNode("Docker", "cloud", 3, (), 20, ("docker", "container")),
    "kubernetes": SkillNode("Kubernetes", "cloud", 4, ("docker",), 30, ("kubernetes", "k8s")),
    "system design": SkillNode("System Design", "architecture", 4, ("rest", "sql", "redis"), 40, ("system design", "scalability", "sharding", "load balancer")),
    "dsa": SkillNode("Data Structures & Algorithms", "cs", 3, (), 45, ("dsa", "algorithm", "complexity", "tree", "graph", "heap")),
    "machine learning": SkillNode("Machine Learning", "ml", 4, ("python",), 45, ("machine learning", "ml", "bias", "variance", "regularization")),
    "rag": SkillNode("RAG & Vector Search", "ml", 4, ("python", "machine learning"), 25, ("rag", "faiss", "embedding", "chunking", "retrieval")),
}

CURATED_RESOURCES: dict[str, list[dict[str, str]]] = {
    "sql": [{"title": "Use The Index, Luke", "url": "https://use-the-index-luke.com/"}],
    "redis": [{"title": "Redis Persistence & Caching Docs", "url": "https://redis.io/docs/latest/operate/oss_and_stack/management/persistence/"}],
    "fastapi": [{"title": "FastAPI Official Tutorial", "url": "https://fastapi.tiangolo.com/tutorial/"}],
    "system design": [{"title": "System Design Primer", "url": "https://github.com/donnemartin/system-design-primer"}],
    "rag": [{"title": "FAISS Wiki & Guides", "url": "https://github.com/facebookresearch/faiss/wiki"}],
    "dsa": [{"title": "NeetCode Practice Roadmap", "url": "https://neetcode.io/roadmap"}],
}


def build_structured_roadmap(missing_concepts: list[str], weak_topics: list[str]) -> list[dict]:
    """Map interview gaps onto prerequisite-ordered study phases with curated resources."""
    combined_text = " ".join(missing_concepts + weak_topics).lower()
    matched_keys: list[str] = []

    for key, node in SKILL_TAXONOMY.items():
        if key in combined_text or any(alias in combined_text for alias in node.aliases):
            matched_keys.append(key)

    # Expand with direct prerequisites so learners close fundamentals first
    ordered_keys: list[str] = []
    seen: set[str] = set()

    def _visit(k: str) -> None:
        if k in seen or k not in SKILL_TAXONOMY:
            return
        for prereq in SKILL_TAXONOMY[k].prerequisites:
            _visit(prereq)
        seen.add(k)
        ordered_keys.append(k)

    for k in matched_keys:
        _visit(k)

    if not ordered_keys:
        ordered_keys = ["dsa", "system design"]

    phases = [
        {"phase": 1, "title": "Core Foundations", "duration": "Weeks 1–2", "topics": []},
        {"phase": 2, "title": "Applied Implementation", "duration": "Weeks 3–4", "topics": []},
        {"phase": 3, "title": "Interview-Ready Mastery", "duration": "Weeks 5–6", "topics": []},
    ]

    for key in ordered_keys:
        node = SKILL_TAXONOMY[key]
        bucket_idx = 0 if node.difficulty <= 2 else (1 if node.difficulty == 3 else 2)
        links = CURATED_RESOURCES.get(
            key,
            [{"title": f"Study {node.name}", "url": f"https://www.google.com/search?q={quote_plus(node.name + ' interview guide')}"}],
        )
        phases[bucket_idx]["topics"].append(
            {
                "name": node.name,
                "category": node.category,
                "estimated_hours": node.hours,
                "prerequisites": [SKILL_TAXONOMY[p].name for p in node.prerequisites if p in SKILL_TAXONOMY],
                "resources": links,
            }
        )

    return [p for p in phases if p["topics"]]
