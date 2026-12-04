"""Root router composition with protected middleware wiring."""

from aiogram import Router

from bot.handlers.admin import create_admin_router
from bot.handlers.fallback import create_fallback_router
from bot.handlers.registration import create_registration_router
from bot.handlers.subscription import create_subscription_router
from bot.handlers.webapp import create_webapp_router
from bot.middlewares.registration import RegistrationMiddleware
from bot.middlewares.subscription import SubscriptionMiddleware


def build_root_router() -> Router:
    """Assemble and return a fresh root router with proper middleware guards."""
    root_router = Router(name="root")

    protected_router = Router(name="protected")
    reg_guard = RegistrationMiddleware()
    sub_guard = SubscriptionMiddleware()

    protected_router.message.middleware(reg_guard)
    protected_router.message.middleware(sub_guard)
    protected_router.callback_query.middleware(reg_guard)
    protected_router.callback_query.middleware(sub_guard)

    protected_router.include_router(create_webapp_router())
    protected_router.include_router(create_fallback_router())

    root_router.include_router(create_admin_router())
    root_router.include_router(create_registration_router())
    root_router.include_router(create_subscription_router())
    root_router.include_router(protected_router)
    return root_router
