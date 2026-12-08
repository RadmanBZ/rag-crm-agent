from typing import Annotated
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from fastapi import APIRouter, Query

from app.core.deps import CurrentPrincipal
from app.core.errors import DomainError
from app.modules.analytics import service
from app.modules.analytics.schemas import AnalyticsOut

router = APIRouter(prefix="/analytics", tags=["analytics"])


@router.get("/overview")
async def overview(
    p: CurrentPrincipal,
    days: Annotated[int, Query(ge=7, le=180)] = 30,
    tz: Annotated[str, Query(max_length=64)] = "UTC",
) -> AnalyticsOut:
    """KPIs, daily series and breakdowns for the dashboard, computed under RLS.

    `tz` (IANA name, e.g. Asia/Muscat) buckets days and hours in the viewer's local time."""
    try:
        ZoneInfo(tz)
    except (ZoneInfoNotFoundError, ValueError) as e:
        raise DomainError("Unknown time zone") from e
    return await service.overview(p.tenant_id, days, tz=tz)
