Android Chrome only allows full PWA installation over https:// or
  http://localhost. If you opened your PC's local Wi-Fi IP (like
  http://192.168.x.x:4173) over plain http://, Chrome blocks the service worker and
  shows "This app cannot be installed".

  Here are the 3 easiest ways to install it on your Android phone:

  ### 1. Deploy to free HTTPS hosting (Recommended for daily use)

  Deploy the app to Vercel, Netlify, or Cloudflare Pages (make sure to add
  VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in the host's environment variables):

  • Open the https://... URL in Android Chrome.
  • Tap ⋮ (top-right menu) → Install app.

  ### 2. Test locally over USB using localhost (No deploy needed)

  1. Plug your Android phone into your PC via USB (with USB Debugging enabled).
  2. On your PC's Chrome, go to chrome://inspect/#devices.
  3. Click Port forwarding…, add 4173 → localhost:4173, and check Enable port
  forwarding.
  4. On your phone's Chrome, open http://localhost:4173 and tap ⋮ → Install app.

  ### 3. Quick temporary HTTPS tunnel

  Run a tunnel to your running preview server (port 4173), such as:

    npx cloudflared tunnel --url http://localhost:4173

  Open the generated https://...trycloudflare.com link in Android Chrome and tap ⋮ →
  Install app.