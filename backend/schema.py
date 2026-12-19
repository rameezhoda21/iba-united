from sqlalchemy.schema import CreateTable
from sqlalchemy.dialects.postgresql import dialect
from .db import meta, local

assert not local
print("begin;")
for table in meta.sorted_tables:
    print(str(CreateTable(table).compile(dialect=dialect())) + ";")
    print(f"alter table {table.name} enable row level security;")
    print(f"revoke all on {table.name} from anon, authenticated;")
print(
    "alter table matches add foreign key (tournament,season) references tournaments(id,season);"
)
print(
    "alter table matches add foreign key (id,motm) references appearances(match,player) deferrable initially deferred;"
)
print("commit;")
