#!/usr/bin/env python3
"""Validate the Render schema against AgentX ORM metadata and safely align Alembic.

Only stamps revision 0006 when every expected model table, column, index and FK exists.
It never creates, drops, or alters application tables.
"""
from __future__ import annotations

import os
import sys
from pathlib import Path
from sqlalchemy import UniqueConstraint

source_url = os.environ.get("SOURCE_DATABASE_URL", "").strip()
if not source_url:
    raise SystemExit("SOURCE_DATABASE_URL is required")

# Make the Alembic environment use the Render URL before importing app settings.
os.environ["DATABASE_URL"] = source_url
backend = Path(__file__).resolve().parents[1] / "backend"
sys.path.insert(0, str(backend))
os.chdir(backend)

from sqlalchemy import create_engine, inspect, text  # noqa: E402
from alembic.config import Config  # noqa: E402
from alembic import command  # noqa: E402
from app.database import Base  # noqa: E402
from app import models  # noqa: F401,E402

engine = create_engine(__import__("app.config", fromlist=["settings"]).settings.database_url, pool_pre_ping=True)
inspector = inspect(engine)
actual_tables = set(inspector.get_table_names())
expected_tables = set(Base.metadata.tables)
missing_tables = sorted(expected_tables - actual_tables)
if missing_tables:
    raise SystemExit(f"STOP: source DB is missing tables: {missing_tables}. No migration stamp applied.")

problems: list[str] = []
for table_name, table in Base.metadata.tables.items():
    actual_columns = {item["name"] for item in inspector.get_columns(table_name)}
    expected_columns = {column.name for column in table.columns}
    missing_columns = sorted(expected_columns - actual_columns)
    if missing_columns:
        problems.append(f"{table_name}: missing columns {missing_columns}")

    actual_indexes = {item["name"] for item in inspector.get_indexes(table_name) if item.get("name")}
    expected_indexes = {index.name for index in table.indexes if index.name}
    missing_indexes = sorted(expected_indexes - actual_indexes)
    if missing_indexes:
        problems.append(f"{table_name}: missing indexes {missing_indexes}")

    actual_fks = set()
    for fk in inspector.get_foreign_keys(table_name):
        for local_col, remote_col in zip(fk.get("constrained_columns") or [], fk.get("referred_columns") or []):
            actual_fks.add((local_col, fk.get("referred_table"), remote_col))
    expected_fks = {
        (fk.parent.name, fk.column.table.name, fk.column.name)
        for fk in table.foreign_keys
    }
    missing_fks = sorted(expected_fks - actual_fks)
    if missing_fks:
        problems.append(f"{table_name}: missing foreign keys {missing_fks}")

    actual_pk = inspector.get_pk_constraint(table_name).get("constrained_columns") or []
    expected_pk = [column.name for column in table.primary_key.columns]
    if list(actual_pk) != expected_pk:
        problems.append(f"{table_name}: primary key mismatch (expected {expected_pk}, got {actual_pk})")

    actual_unique = {
        tuple(item.get("column_names") or [])
        for item in inspector.get_unique_constraints(table_name)
    }
    expected_unique = {
        tuple(column.name for column in constraint.columns)
        for constraint in table.constraints
        if isinstance(constraint, UniqueConstraint)
    }
    missing_unique = sorted(expected_unique - actual_unique)
    if missing_unique:
        problems.append(f"{table_name}: missing unique constraints {missing_unique}")

if problems:
    print("SCHEMA VALIDATION FAILED:")
    for problem in problems:
        print(" -", problem)
    raise SystemExit("No Alembic stamp applied. Preserve the source DB and investigate first.")

with engine.connect() as connection:
    if "alembic_version" not in actual_tables:
        raise SystemExit("STOP: alembic_version table missing; no automatic stamp applied.")
    versions = [row[0] for row in connection.execute(text("SELECT version_num FROM alembic_version")).all()]

print("SCHEMA VALIDATION: complete")
print("MODEL TABLES:", len(expected_tables))
print("ALEMBIC BEFORE:", versions)

if versions == ["0006_competition_runtime"]:
    print("Alembic is already at 0006; no stamp needed.")
elif versions in (["0005_groq_request_budget"], ["0001_initial_schema"], []):
    print("All ORM tables, columns, indexes and foreign keys exist; aligning revision to 0006 without DDL.")
    cfg = Config(str(backend / "alembic.ini"))
    command.stamp(cfg, "0006_competition_runtime")
    with engine.connect() as connection:
        after = [row[0] for row in connection.execute(text("SELECT version_num FROM alembic_version")).all()]
    print("ALEMBIC AFTER:", after)
    if after != ["0006_competition_runtime"]:
        raise SystemExit(f"Unexpected Alembic revision after stamp: {after}")
else:
    raise SystemExit(f"Unexpected Alembic revision {versions}; refusing to modify it.")

print("SOURCE DATABASE READY FOR BACKUP.")
