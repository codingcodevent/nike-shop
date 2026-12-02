"""Registration FSM handlers (/start, /cancel, first_name, last_name, phone_number)."""

from __future__ import annotations

import html

from aiogram import Bot, F, Router
from aiogram.filters import Command, CommandStart, StateFilter
from aiogram.fsm.context import FSMContext
from aiogram.types import Message

from bot.config import Settings
from bot.db.models import User
from bot.db.repositories.user_repo import UserRepository
from bot.filters import IsRegisteredFilter
from bot.keyboards.reply import phone_request_keyboard, remove_keyboard
from bot.services.subscription import SubscriptionService
from bot.services.validators import normalize_phone, validate_name
from bot.states.registration import RegistrationStates


async def _finalize_registration(
    message: Message,
    bot: Bot,
    state: FSMContext,
    db_user: User,
    user_repo: UserRepository,
    settings: Settings,
    phone_number: str,
) -> None:
    """Persist completed registration and proceed to subscription / Web App step."""
    data = await state.get_data()
    first_name = data["first_name"]
    last_name = data["last_name"]

    await user_repo.complete_registration(
        user=db_user,
        first_name=first_name,
        last_name=last_name,
        phone_number=phone_number,
    )
    await state.clear()

    await message.answer(
        "✅ <b>Ma'lumotlaringiz muvaffaqiyatli saqlandi!</b>\n"
        f"👤 {html.escape(first_name)} {html.escape(last_name)}\n"
        f"📞 {html.escape(phone_number)}",
        reply_markup=remove_keyboard(),
    )

    await SubscriptionService.deliver_post_registration_step(
        message=message,
        bot=bot,
        user=db_user,
        user_repo=user_repo,
        settings=settings,
    )


def create_registration_router() -> Router:
    """Create a fresh registration FSM router."""
    router = Router(name="registration")

    @router.message(CommandStart(), IsRegisteredFilter(expected=False))
    @router.message(StateFilter(RegistrationStates), CommandStart())
    async def cmd_start_registration(
        message: Message,
        state: FSMContext,
        settings: Settings,
    ) -> None:
        """Start or restart the 3-step registration flow."""
        await state.clear()
        await state.set_state(RegistrationStates.first_name)

        safe_store = html.escape(settings.STORE_NAME)
        await message.answer(
            f"👋 Assalomu alaykum! <b>{safe_store}</b> botiga xush kelibsiz!\n\n"
            "Online magazinimizdan foydalanish uchun avval qisqa ro'yxatdan o'ting.\n\n"
            "1️⃣ <b>Ismingizni</b> kiriting:",
            reply_markup=remove_keyboard(),
        )

    @router.message(StateFilter(RegistrationStates), Command("cancel"))
    async def cmd_cancel_registration(message: Message, state: FSMContext) -> None:
        """Cancel ongoing registration flow."""
        await state.clear()
        await message.answer(
            "❌ Ro'yxatdan o'tish bekor qilindi.\n\n"
            "Qaytadan boshlash uchun /start buyrug'ini yuboring.",
            reply_markup=remove_keyboard(),
        )

    @router.message(RegistrationStates.first_name, F.text)
    async def process_first_name(message: Message, state: FSMContext) -> None:
        """Validate first name and ask for last name."""
        first_name = validate_name(message.text)
        if first_name is None:
            await message.answer(
                "❗ Iltimos, to'g'ri <b>ism</b> kiriting (kamida 2 ta harf, buyruq bo'lmasin):"
            )
            return

        await state.update_data(first_name=first_name)
        await state.set_state(RegistrationStates.last_name)
        await message.answer("2️⃣ <b>Familiyangizni</b> kiriting:")

    @router.message(RegistrationStates.first_name)
    async def invalid_first_name_type(message: Message) -> None:
        """Remind user to send text for first name."""
        await message.answer("❗ Iltimos, ismingizni matn ko'rinishida yuboring:")

    @router.message(RegistrationStates.last_name, F.text)
    async def process_last_name(
        message: Message,
        state: FSMContext,
        settings: Settings,
    ) -> None:
        """Validate last name and request phone number."""
        last_name = validate_name(message.text)
        if last_name is None:
            await message.answer(
                "❗ Iltimos, to'g'ri <b>familiya</b> kiriting (kamida 2 ta harf):"
            )
            return

        await state.update_data(last_name=last_name)
        await state.set_state(RegistrationStates.phone_number)

        hint = (
            "Pastdagi tugmani bosing yoki raqamingizni <code>+998901234567</code> "
            "ko'rinishida yozib yuboring:"
            if settings.ALLOW_MANUAL_PHONE
            else "Pastdagi <b>«📱 Telefon raqamni ulashish»</b> tugmasini bosing:"
        )
        await message.answer(
            f"3️⃣ <b>Telefon raqamingizni</b> yuboring.\n{hint}",
            reply_markup=phone_request_keyboard(),
        )

    @router.message(RegistrationStates.last_name)
    async def invalid_last_name_type(message: Message) -> None:
        """Remind user to send text for last name."""
        await message.answer("❗ Iltimos, familiyangizni matn ko'rinishida yuboring:")

    @router.message(RegistrationStates.phone_number, F.contact)
    async def process_phone_contact(
        message: Message,
        bot: Bot,
        state: FSMContext,
        db_user: User,
        user_repo: UserRepository,
        settings: Settings,
    ) -> None:
        """Accept phone number shared via Telegram Contact button."""
        contact = message.contact
        if contact is None or (
            contact.user_id is not None
            and message.from_user is not None
            and contact.user_id != message.from_user.id
        ):
            await message.answer(
                "❗ Iltimos, faqat o'zingizga tegishli telefon raqamni ulashing.",
                reply_markup=phone_request_keyboard(),
            )
            return

        phone_number = normalize_phone(contact.phone_number)
        if phone_number is None:
            await message.answer(
                "❗ Telefon raqam formati noto'g'ri. Qaytadan urinib ko'ring.",
                reply_markup=phone_request_keyboard(),
            )
            return

        await _finalize_registration(
            message=message,
            bot=bot,
            state=state,
            db_user=db_user,
            user_repo=user_repo,
            settings=settings,
            phone_number=phone_number,
        )

    @router.message(RegistrationStates.phone_number, F.text)
    async def process_phone_text(
        message: Message,
        bot: Bot,
        state: FSMContext,
        db_user: User,
        user_repo: UserRepository,
        settings: Settings,
    ) -> None:
        """Optionally accept manually typed phone number when ALLOW_MANUAL_PHONE=True."""
        if not settings.ALLOW_MANUAL_PHONE:
            await message.answer(
                "❗ Iltimos, pastdagi <b>«📱 Telefon raqamni ulashish»</b> tugmasidan foydalaning.",
                reply_markup=phone_request_keyboard(),
            )
            return

        phone_number = normalize_phone(message.text)
        if phone_number is None:
            await message.answer(
                "❗ Telefon raqam noto'g'ri kiritildi.\n"
                "Masalan: <code>+998901234567</code> yoki pastdagi tugmani bosing.",
                reply_markup=phone_request_keyboard(),
            )
            return

        await _finalize_registration(
            message=message,
            bot=bot,
            state=state,
            db_user=db_user,
            user_repo=user_repo,
            settings=settings,
            phone_number=phone_number,
        )

    @router.message(RegistrationStates.phone_number)
    async def invalid_phone_type(message: Message) -> None:
        """Remind user to share contact or valid phone number."""
        await message.answer(
            "❗ Iltimos, telefon raqamingizni tugma orqali ulashing.",
            reply_markup=phone_request_keyboard(),
        )

    return router
