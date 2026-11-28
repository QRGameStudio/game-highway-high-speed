all: compile

clean:
	rm -rf dist/

compile:
	node ../util-games-builder/build-game.js game.html --too-large-ok --no-qr --no-aux --no-aux --no-qr

run:
	node ../util-games-builder/build-game.js game.html run --too-large-ok

debug:
	node ../util-games-builder/build-game.js game.html debug --too-large-ok

autobuild:
	node ../util-games-builder/run-from-source.js game.html

autobuild-local:
	node ../util-games-builder/run-from-source.js --web-libs=../web-libs/ --web-path=../web-qrpr.eu/ game.html

test:
	npm test

.PHONY: all clean compile run debug autobuild autobuild-local test
.SILENT:
