#!/bin/sh
# Copies the source (no node_modules/dist) into the shared project files folder.
set -e
DEST=/mnt/project-files/my-expenses-app
mkdir -p "$DEST/"
tar --exclude=node_modules --exclude=dist --exclude=dev-dist --exclude=.git -cf - . | (cd "$DEST/" && tar -xf -)
echo "synced to $DEST"
