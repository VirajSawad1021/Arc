"""
Auth router — JWT verification against Supabase.
"""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from jose import jwt, JWTError

from config import get_settings
from db import get_supabase

router = APIRouter()
settings = get_settings()


class TokenRequest(BaseModel):
    token: str


@router.post("/verify")
async def verify_token(body: TokenRequest):
    """
    Decode and verify a Supabase JWT.
    Returns the user payload on success.
    """
    try:
        # Supabase JWTs are signed with the service role / anon key's JWT secret.
        # For RS256 tokens fetch the JWKS; for HS256 use the service role secret.
        payload = jwt.decode(
            body.token,
            settings.supabase_jwt_secret if hasattr(settings, "supabase_jwt_secret") else settings.supabase_service_role_key,
            algorithms=["HS256"],
            options={"verify_aud": False},
        )
        return {"valid": True, "user_id": payload.get("sub"), "payload": payload}
    except JWTError as exc:
        raise HTTPException(status_code=401, detail=f"Invalid token: {exc}")


@router.get("/me")
async def get_me(user_id: str):
    """Fetch user profile from Supabase by user_id."""
    try:
        supabase = get_supabase()
        resp = supabase.table("profiles").select("*").eq("id", user_id).single().execute()
        return resp.data
    except Exception as exc:
        raise HTTPException(status_code=404, detail=str(exc))
