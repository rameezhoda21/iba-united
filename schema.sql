begin;

CREATE TABLE players (
	id VARCHAR NOT NULL, 
	name VARCHAR NOT NULL, 
	account VARCHAR, 
	status VARCHAR NOT NULL, 
	number INTEGER, 
	position VARCHAR, 
	foot VARCHAR, 
	photo VARCHAR, 
	PRIMARY KEY (id), 
	UNIQUE (account)
)

;
alter table players enable row level security;
revoke all on players from anon, authenticated;

CREATE TABLE seasons (
	id VARCHAR NOT NULL, 
	name VARCHAR NOT NULL, 
	archived BOOLEAN NOT NULL, 
	PRIMARY KEY (id)
)

;
alter table seasons enable row level security;
revoke all on seasons from anon, authenticated;

CREATE TABLE tournaments (
	id VARCHAR NOT NULL, 
	name VARCHAR NOT NULL, 
	season VARCHAR NOT NULL, 
	start DATE, 
	"end" DATE, 
	location VARCHAR, 
	format VARCHAR, 
	place INTEGER, 
	PRIMARY KEY (id), 
	UNIQUE (id, season), 
	FOREIGN KEY(season) REFERENCES seasons (id)
)

;
alter table tournaments enable row level security;
revoke all on tournaments from anon, authenticated;

CREATE TABLE training (
	id VARCHAR NOT NULL, 
	season VARCHAR NOT NULL, 
	date DATE, 
	venue VARCHAR, 
	PRIMARY KEY (id), 
	FOREIGN KEY(season) REFERENCES seasons (id)
)

;
alter table training enable row level security;
revoke all on training from anon, authenticated;

CREATE TABLE attendance (
	session VARCHAR NOT NULL, 
	player VARCHAR NOT NULL, 
	PRIMARY KEY (session, player), 
	FOREIGN KEY(session) REFERENCES training (id), 
	FOREIGN KEY(player) REFERENCES players (id)
)

;
alter table attendance enable row level security;
revoke all on attendance from anon, authenticated;

CREATE TABLE matches (
	id VARCHAR NOT NULL, 
	season VARCHAR NOT NULL, 
	tournament VARCHAR, 
	date DATE NOT NULL, 
	opponent VARCHAR, 
	venue VARCHAR, 
	stage VARCHAR, 
	formation VARCHAR, 
	scored INTEGER, 
	conceded INTEGER, 
	motm VARCHAR,
    pens_for INTEGER,
    pens_against INTEGER,
    CONSTRAINT valid_shootout CHECK ((pens_for IS NULL AND pens_against IS NULL) OR
    (pens_for IS NOT NULL AND pens_against IS NOT NULL AND
     pens_for >= 0 AND pens_against >= 0 AND pens_for <> pens_against AND
     tournament IS NOT NULL AND NOT walkover AND scored IS NOT NULL AND conceded IS NOT NULL AND scored = conceded)),
    walkover BOOLEAN NOT NULL DEFAULT FALSE CHECK (NOT walkover OR (scored IS NULL AND conceded IS NULL AND motm IS NULL)), 
	PRIMARY KEY (id), 
	CHECK ((scored is null and conceded is null and motm is null) or (scored is not null and conceded is not null and scored>=0 and conceded>=0 and motm is not null)), 
	FOREIGN KEY(season) REFERENCES seasons (id), 
	FOREIGN KEY(tournament) REFERENCES tournaments (id), 
	FOREIGN KEY(motm) REFERENCES players (id)
)

;
alter table matches enable row level security;
revoke all on matches from anon, authenticated;

CREATE TABLE appearances (
	match VARCHAR NOT NULL, 
	player VARCHAR NOT NULL, 
	goals INTEGER NOT NULL, 
	PRIMARY KEY (match, player), 
	CHECK (goals>=0), 
	FOREIGN KEY(match) REFERENCES matches (id), 
	FOREIGN KEY(player) REFERENCES players (id)
)

;
alter table appearances enable row level security;
revoke all on appearances from anon, authenticated;

CREATE TABLE availability (
	match VARCHAR NOT NULL, 
	player VARCHAR NOT NULL, 
	available BOOLEAN NOT NULL, 
	PRIMARY KEY (match, player), 
	FOREIGN KEY(match) REFERENCES matches (id), 
	FOREIGN KEY(player) REFERENCES players (id)
)

;
alter table availability enable row level security;
revoke all on availability from anon, authenticated;
alter table matches add foreign key (tournament,season) references tournaments(id,season);
alter table matches add foreign key (id,motm) references appearances(match,player) deferrable initially deferred;
commit;
