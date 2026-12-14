"""Live tech job listings aggregator adapted from CareerTwin for one-click interview prep."""
from __future__ import annotations

from urllib.parse import quote_plus
import httpx


def fetch_live_jobs(role: str = "software engineer", location: str = "india", limit: int = 10) -> list[dict]:
    """Fetch live openings from free no-auth job APIs with direct search-link fallback."""
    jobs: list[dict] = []

    # 1. Jobicy (free, no auth, tech/remote)
    try:
        tag = role.lower().split()[0] if role.strip() else "developer"
        tag_map = {
            "backend": "backend",
            "frontend": "frontend",
            "full": "full-stack",
            "python": "python",
            "java": "java",
            "react": "react",
            "data": "data",
            "machine": "machine-learning",
            "ml": "machine-learning",
            "devops": "devops",
        }
        for k, v in tag_map.items():
            if k in role.lower():
                tag = v
                break
        with httpx.Client(timeout=8.0, headers={"User-Agent": "IntervAI/1.0"}) as client:
            resp = client.get(f"https://jobicy.com/api/v2/remote-jobs?count={min(limit, 15)}&tag={quote_plus(tag)}")
        if resp.status_code == 200:
            for row in resp.json().get("jobs", [])[:limit]:
                title = str(row.get("jobTitle") or "").strip()
                url = str(row.get("url") or "").strip()
                if title and url:
                    jobs.append(
                        {
                            "title": title,
                            "company": str(row.get("companyName") or "Unknown"),
                            "location": str(row.get("jobGeo") or "Remote"),
                            "url": url,
                            "source": "jobicy",
                            "description_snippet": str(row.get("jobExcerpt") or "")[:400],
                        }
                    )
    except Exception:
        pass

    # 2. Arbeitnow fallback (free, no auth)
    if not jobs:
        try:
            with httpx.Client(timeout=8.0, headers={"User-Agent": "IntervAI/1.0"}) as client:
                resp = client.get(f"https://www.arbeitnow.com/api/job-board-api?search={quote_plus(role)}")
            if resp.status_code == 200:
                for row in resp.json().get("data", [])[:limit]:
                    title = str(row.get("title") or "").strip()
                    url = str(row.get("url") or "").strip()
                    if title and url:
                        jobs.append(
                            {
                                "title": title,
                                "company": str(row.get("company_name") or "Unknown"),
                                "location": str(row.get("location") or "Remote"),
                                "url": url,
                                "source": "arbeitnow",
                                "description_snippet": ", ".join(row.get("tags") or [])[:300],
                            }
                        )
        except Exception:
            pass

    # 3. Remotive fallback
    if not jobs:
        try:
            with httpx.Client(timeout=8.0, headers={"User-Agent": "IntervAI/1.0"}) as client:
                resp = client.get(f"https://remotive.com/api/remote-jobs?search={quote_plus(role)}&limit={limit}")
            if resp.status_code == 200:
                for row in resp.json().get("jobs", [])[:limit]:
                    title = str(row.get("title") or "").strip()
                    url = str(row.get("url") or "").strip()
                    if title and url:
                        jobs.append(
                            {
                                "title": title,
                                "company": str(row.get("company_name") or "Unknown"),
                                "location": str(row.get("candidate_required_location") or "Remote"),
                                "url": url,
                                "source": "remotive",
                                "description_snippet": str(row.get("category") or ""),
                            }
                        )
        except Exception:
            pass

    # 4. Deterministic search-link fallback so results are never empty offline
    if not jobs:
        enc_role = quote_plus(role)
        enc_loc = quote_plus(location or "India")
        jobs = [
            {
                "title": f"{role} Openings on LinkedIn",
                "company": "LinkedIn",
                "location": location or "India",
                "url": f"https://www.linkedin.com/jobs/search/?keywords={enc_role}&location={enc_loc}",
                "source": "search-link",
                "description_snippet": f"Search current {role} job descriptions to paste into IntervAI.",
            },
            {
                "title": f"{role} Jobs on Naukri",
                "company": "Naukri.com",
                "location": location or "India",
                "url": f"https://www.naukri.com/{enc_role.replace('+', '-')}-jobs",
                "source": "search-link",
                "description_snippet": f"Browse {role} listings and skills in {location or 'India'}.",
            },
            {
                "title": f"{role} Jobs on Indeed",
                "company": "Indeed",
                "location": location or "India",
                "url": f"https://www.indeed.co.in/jobs?q={enc_role}&l={enc_loc}",
                "source": "search-link",
                "description_snippet": f"Find {role} descriptions and requirements.",
            },
        ]

    return jobs[:limit]
