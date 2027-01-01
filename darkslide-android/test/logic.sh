#!/bin/bash
# The logic tests. They need only a JDK and ANDROID_JAR.
set -e; cd "$(dirname "$0")/.."; rm -rf out/logic; mkdir -p out/logic
P=src/io/github/knaka94/darkslide
javac -nowarn -Xlint:-options -encoding UTF-8 -d out/logic $P/{Exif,Photo,Source,CameraSource,Shelf,History}.java test/logic/*.java
java -cp out/logic io.github.knaka94.darkslide.LogicTest
