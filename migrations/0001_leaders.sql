CREATE TABLE leaders (
 level INTEGER NOT NULL,
 player TEXT NOT NULL,
 name TEXT NOT NULL,
 score INTEGER NOT NULL,
 metres INTEGER NOT NULL,
 points INTEGER NOT NULL,
 PRIMARY KEY(level,player)
);
CREATE INDEX leaders_rank ON leaders(level,points DESC,score DESC);
