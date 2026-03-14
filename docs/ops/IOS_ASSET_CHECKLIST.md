# iOS App Asset Checklist

This checklist documents the current `app.json` image references and on-disk validation.

## Referenced Paths

- `icon`: `./assets/images/icon.png`
- `splash.image`: `./assets/images/splash-icon.png`
- `android.adaptiveIcon.foregroundImage`: `./assets/images/adaptive-icon.png`
- `web.favicon`: `./assets/images/favicon.png`

## File Validation

- `assets/images/icon.png`: exists, `1024x1024`
- `assets/images/splash-icon.png`: exists, `1024x1024`
- `assets/images/adaptive-icon.png`: exists, `1024x1024`
- `assets/images/favicon.png`: exists, `48x48`

## Verification Commands

```bash
ls -la assets/images
for f in assets/images/icon.png assets/images/splash-icon.png assets/images/adaptive-icon.png assets/images/favicon.png; do
  echo "== $f"
  sips -g pixelWidth -g pixelHeight "$f" 2>/dev/null | sed -n '2,4p'
done
npx expo config --type public
```

## Notes

- Expo config validation currently succeeds.
- Final visual quality/brand review is still required before App Store submission.
