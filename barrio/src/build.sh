#!/bin/sh
# Builds ../style.css: the rules (style.src.css), then the embedded fonts (fonts.css). Edit style.src.css, then run: sh build.sh
# Author: Karl Bien Madrid
cd "$(dirname "$0")" && cat style.src.css fonts.css > ../style.css
