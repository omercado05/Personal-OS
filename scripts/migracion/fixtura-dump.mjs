// Dump sintético (datos inventados) con el formato de mysqldump 8.4.
export const DUMP_SINTETICO = String.raw`-- MySQL dump 10.13
/*!40103 SET TIME_ZONE='+00:00' */;
DROP TABLE IF EXISTS ${"`"}users${"`"};
CREATE TABLE ${"`"}users${"`"} (
  ${"`"}id${"`"} bigint NOT NULL AUTO_INCREMENT,
  ${"`"}email${"`"} varchar(320) DEFAULT NULL,
  ${"`"}stack_user_id${"`"} varchar(255) NOT NULL,
  ${"`"}display_name${"`"} varchar(255) DEFAULT NULL,
  ${"`"}created_at${"`"} datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  ${"`"}updated_at${"`"} datetime(3) NOT NULL,
  PRIMARY KEY (${"`"}id${"`"}),
  UNIQUE KEY ${"`"}users_stack_user_id_key${"`"} (${"`"}stack_user_id${"`"})
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4;
LOCK TABLES ${"`"}users${"`"} WRITE;
INSERT INTO ${"`"}users${"`"} VALUES (1,'e2e@ejemplo.test','stack-e2e','Pruebas','2026-01-01 00:00:00.000','2026-01-01 00:00:00.000'),(2,'yo@ejemplo.test','stack-real','Íñigo Peña 🚀','2026-12-17 05:00:00.000','2026-12-17 05:00:00.000');
UNLOCK TABLES;
CREATE TABLE ${"`"}tags${"`"} (
  ${"`"}id${"`"} bigint NOT NULL AUTO_INCREMENT,
  ${"`"}name${"`"} varchar(100) NOT NULL,
  ${"`"}created_at${"`"} datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (${"`"}id${"`"})
) ENGINE=InnoDB;
INSERT INTO ${"`"}tags${"`"} VALUES (1,'e2e','2026-01-01 00:00:00.000'),(2,'vue','2026-02-01 10:00:00.123'),(3,'sin uso','2026-02-01 10:00:00.123');
CREATE TABLE ${"`"}knowledge_entries${"`"} (
  ${"`"}id${"`"} bigint NOT NULL AUTO_INCREMENT,
  ${"`"}user_id${"`"} bigint NOT NULL,
  ${"`"}title${"`"} varchar(255) NOT NULL,
  ${"`"}content${"`"} text NOT NULL,
  ${"`"}category${"`"} varchar(50) NOT NULL,
  ${"`"}created_at${"`"} datetime(3) NOT NULL,
  ${"`"}updated_at${"`"} datetime(3) NOT NULL,
  PRIMARY KEY (${"`"}id${"`"})
) ENGINE=InnoDB;
INSERT INTO ${"`"}knowledge_entries${"`"} VALUES (10,1,'E2E','x','NOTE','2026-01-01 00:00:00.000','2026-01-01 00:00:00.000'),(11,2,'L\'apunte \"citado\"','línea 1\nlínea 2\tcon tab \\ barra','NOTE','2026-12-17 05:00:00.000','2026-12-17 05:00:00.000');
CREATE TABLE ${"`"}knowledge_entry_tags${"`"} (
  ${"`"}knowledge_entry_id${"`"} bigint NOT NULL,
  ${"`"}tag_id${"`"} bigint NOT NULL,
  PRIMARY KEY (${"`"}knowledge_entry_id${"`"},${"`"}tag_id${"`"})
) ENGINE=InnoDB;
INSERT INTO ${"`"}knowledge_entry_tags${"`"} VALUES (10,1),(11,2);
CREATE TABLE ${"`"}projects${"`"} (
  ${"`"}id${"`"} bigint NOT NULL AUTO_INCREMENT,
  ${"`"}user_id${"`"} bigint NOT NULL,
  ${"`"}name${"`"} varchar(255) NOT NULL,
  ${"`"}description${"`"} text,
  ${"`"}status${"`"} varchar(30) NOT NULL,
  ${"`"}url${"`"} varchar(2048) DEFAULT NULL,
  ${"`"}repository_url${"`"} varchar(2048) DEFAULT NULL,
  ${"`"}created_at${"`"} datetime(3) NOT NULL,
  ${"`"}updated_at${"`"} datetime(3) NOT NULL,
  PRIMARY KEY (${"`"}id${"`"})
) ENGINE=InnoDB;
INSERT INTO ${"`"}projects${"`"} VALUES (20,1,'P e2e',NULL,'ACTIVE',NULL,NULL,'2026-01-01 00:00:00.000','2026-01-01 00:00:00.000'),(21,2,'Mi app',NULL,'ACTIVE','https://ejemplo.test',NULL,'2026-12-17 05:00:00.000','2026-12-17 05:00:00.000');
CREATE TABLE ${"`"}project_technologies${"`"} (
  ${"`"}project_id${"`"} bigint NOT NULL,
  ${"`"}name${"`"} varchar(100) NOT NULL,
  PRIMARY KEY (${"`"}project_id${"`"},${"`"}name${"`"})
) ENGINE=InnoDB;
INSERT INTO ${"`"}project_technologies${"`"} VALUES (20,'mysql'),(21,'vue'),(21,'ionic');
CREATE TABLE ${"`"}tasks${"`"} (
  ${"`"}id${"`"} bigint NOT NULL AUTO_INCREMENT,
  ${"`"}user_id${"`"} bigint NOT NULL,
  ${"`"}project_id${"`"} bigint DEFAULT NULL,
  ${"`"}title${"`"} varchar(255) NOT NULL,
  ${"`"}description${"`"} text,
  ${"`"}status${"`"} enum('PENDING','COMPLETED') NOT NULL DEFAULT 'PENDING',
  ${"`"}priority${"`"} enum('LOW','MEDIUM','HIGH') NOT NULL DEFAULT 'MEDIUM',
  ${"`"}due_at${"`"} datetime(3) DEFAULT NULL,
  ${"`"}completed_at${"`"} datetime(3) DEFAULT NULL,
  ${"`"}created_at${"`"} datetime(3) NOT NULL,
  ${"`"}updated_at${"`"} datetime(3) NOT NULL,
  PRIMARY KEY (${"`"}id${"`"})
) ENGINE=InnoDB;
INSERT INTO ${"`"}tasks${"`"} VALUES (30,1,20,'T e2e',NULL,'PENDING','LOW',NULL,NULL,'2026-01-01 00:00:00.000','2026-01-01 00:00:00.000'),(31,2,21,'Tarea año',NULL,'COMPLETED','HIGH','2026-12-17 05:00:00.000','2026-12-17 06:30:00.500','2026-12-17 05:00:00.000','2026-12-17 05:00:00.000'),(32,2,NULL,'Suelta','d','PENDING','MEDIUM',NULL,NULL,'2026-12-17 05:00:00.000','2026-12-17 05:00:00.000');
UNLOCK TABLES;
`;
