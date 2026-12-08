from fastapi import APIRouter, status

from app.core.deps import CurrentPrincipal
from app.modules.auth import service
from app.modules.auth.schemas import LoginIn, MeOut, SignupIn, TokenOut

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/signup", status_code=status.HTTP_201_CREATED)
async def signup(body: SignupIn) -> TokenOut:
    return TokenOut(access_token=await service.signup(body))


@router.post("/login")
async def login(body: LoginIn) -> TokenOut:
    return TokenOut(access_token=await service.login(body))


@router.get("/me")
async def me(p: CurrentPrincipal) -> MeOut:
    return await service.me(p)
