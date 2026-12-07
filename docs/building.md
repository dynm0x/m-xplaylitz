# Building the Android app

1. Push to GitHub.
2. Tag a release: `git tag v2.3.2 && git push --tags`.
3. The *Release* workflow builds the APK and attaches it to the GitHub Release.

After editing web files run `bash scripts/sync-www.sh` so `www/` matches.
