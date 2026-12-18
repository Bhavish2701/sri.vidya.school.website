#!/usr/bin/env bash
set -euo pipefail

echo "[Shard Init] Waiting for config servers and shard nodes to accept connections..."
sleep 5

echo "[Shard Init] Initiating Config Server Replica Set (configrs)..."
mongosh --host configsvr1 --port 27019 --quiet --eval '
try {
  rs.status();
  print("[configrs] Already initialized.");
} catch (e) {
  rs.initiate({
    _id: "configrs",
    configsvr: true,
    members: [
      { _id: 0, host: "configsvr1:27019" },
      { _id: 1, host: "configsvr2:27019" },
      { _id: 2, host: "configsvr3:27019" }
    ]
  });
}
'

echo "[Shard Init] Initiating Shard 1 Replica Set (shard1rs: 1 Primary + 2 Secondaries)..."
mongosh --host shard1-primary --port 27018 --quiet --eval '
try {
  rs.status();
  print("[shard1rs] Already initialized.");
} catch (e) {
  rs.initiate({
    _id: "shard1rs",
    members: [
      { _id: 0, host: "shard1-primary:27018", priority: 2 },
      { _id: 1, host: "shard1-secondary1:27018", priority: 1 },
      { _id: 2, host: "shard1-secondary2:27018", priority: 1 }
    ]
  });
}
'

echo "[Shard Init] Initiating Shard 2 Replica Set (shard2rs: 1 Primary + 2 Secondaries)..."
mongosh --host shard2-primary --port 27018 --quiet --eval '
try {
  rs.status();
  print("[shard2rs] Already initialized.");
} catch (e) {
  rs.initiate({
    _id: "shard2rs",
    members: [
      { _id: 0, host: "shard2-primary:27018", priority: 2 },
      { _id: 1, host: "shard2-secondary1:27018", priority: 1 },
      { _id: 2, host: "shard2-secondary2:27018", priority: 1 }
    ]
  });
}
'

echo "[Shard Init] Waiting for Primary elections & mongos-1 readiness..."
until mongosh --host mongos-1 --port 27017 --quiet --eval "db.adminCommand('ping')" >/dev/null 2>&1; do
  sleep 2
done
sleep 5

echo "[Shard Init] Adding shards to mongos-1..."
mongosh --host mongos-1 --port 27017 --quiet --eval '
const existing = db.getSiblingDB("config").shards.find().toArray().map(s => s._id);
if (!existing.includes("shard1rs")) {
  sh.addShard("shard1rs/shard1-primary:27018,shard1-secondary1:27018,shard1-secondary2:27018");
}
if (!existing.includes("shard2rs")) {
  sh.addShard("shard2rs/shard2-primary:27018,shard2-secondary1:27018,shard2-secondary2:27018");
}
'

echo "[Shard Init] Enabling sharding and sharding EMS collections..."
mongosh --host mongos-1 --port 27017 --quiet /scripts/shard-collections.js

echo "[Shard Init] Cluster initialization complete!"
