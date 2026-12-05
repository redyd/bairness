# Python

## Reference layout

```
src/app/
  domain/              student.py, errors.py
  application/
    ports.py           StudentRepository, Clock (typing.Protocol)
    use_cases/         register_student.py
  adapters/
    inbound/api/       routers.py, schemas.py (Pydantic)
    outbound/persistence/  models.py (SQLAlchemy), sqlalchemy_student_repository.py
  main.py              composition root (FastAPI app, wiring)
tests/
```

## Conventions

- Domain objects as `@dataclass` (`frozen=True` for value objects), validated in `__post_init__` or a factory.
- Ports as `typing.Protocol`: adapters satisfy them structurally, no inheritance needed.
- Pydantic only in `adapters/inbound` (request and response schemas). Not in the domain.
- SQLAlchemy ORM models only in `adapters/outbound/persistence`, mapped to domain objects in the repository.
- FastAPI `Depends` stays in the API adapter; use cases receive their ports through `__init__`.
- Domain exceptions translated to HTTP errors with an exception handler in the API adapter.
- Type-check with mypy or pyright if the project uses one.

## Enforce with import-linter

```ini
# .importlinter
[importlinter]
root_package = app

[importlinter:contract:layers]
name = Clean architecture layers
type = layers
layers =
    app.adapters
    app.application
    app.domain

[importlinter:contract:adapters]
name = Inbound and outbound adapters are independent
type = independence
modules =
    app.adapters.inbound
    app.adapters.outbound
```
