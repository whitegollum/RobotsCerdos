# Robots Cerdos Voladores

Web para sortear, dirigir y ver en directo los torneos de combates de robots de cada club. Se entra con la cuenta de PiarApp.

**Estado:** en construcción. La web en uso sigue siendo la anterior hasta que se complete la [migración](specs/005-migracion/spec.md).

## Documentación

- [Constitución](CONSTITUTION.md): las reglas del proyecto. Se lee antes de tocar nada.
- [Especificaciones](specs/README.md): qué se construye, decisiones tomadas y planes.

## Desarrollo de la API

Con Python 3.12, desde `backend/`:

```powershell
py -3.12 -m venv .venv
.venv\Scripts\python -m pip install -r requirements-dev.txt
.venv\Scripts\python -m pytest
```

Las pruebas arrancan su propio PostgreSQL y lo borran al terminar. Para usar otro, define `DATABASE_URL_PRUEBAS`; el nombre de la base debe acabar en `_pruebas`, porque se borra entera.
