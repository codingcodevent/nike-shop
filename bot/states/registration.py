"""FSM states for user registration flow."""

from aiogram.fsm.state import State, StatesGroup


class RegistrationStates(StatesGroup):
    """Step-by-step registration states: first name -> last name -> phone number."""

    first_name = State()
    last_name = State()
    phone_number = State()
