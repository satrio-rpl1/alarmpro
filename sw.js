/* =====================================================
   ALARM PRO — sw.js  (Service Worker)
   Handles background alarm notifications when the
   browser tab is closed / in the background.
   ===================================================== */

const CACHE_NAME = 'alarmpro-v2';
const SW_ALARM_KEY = 'sw_alarms';

// In-memory copy of alarms (persisted in SW while alive)
let swAlarms = [];
let swCheckInterval = null;

// ─── INSTALL & ACTIVATE ──────────────────────────────
self.addEventListener('install', () => {
    self.skipWaiting();
});

self.addEventListener('activate', event => {
    event.waitUntil(self.clients.claim());
});

// ─── MESSAGE FROM PAGE ───────────────────────────────
// The page sends { type: 'SYNC_ALARMS', alarms: [...] } every time alarms change
self.addEventListener('message', event => {
    if (!event.data) return;

    if (event.data.type === 'SYNC_ALARMS') {
        swAlarms = event.data.alarms || [];
        startAlarmCheck();
    }

    if (event.data.type === 'DISMISS_ALARM') {
        // Page dismissed the alarm, nothing extra needed in SW
    }
    if (event.data.type === 'KEEPALIVE') {
        // no-op: receiving a message keeps the SW active briefly
    }
});

// ─── ALARM CHECKER ───────────────────────────────────
function pad(n) { return String(n).padStart(2, '0'); }

function formatTime(time) {
    if (!time) return '';
    const parts = time.split(':');
    if (parts.length === 3 && parts[2] === '00') return parts.slice(0,2).join(':');
    return time;
}

function startAlarmCheck() {
    if (swCheckInterval) clearInterval(swCheckInterval);
    // Check every second so we can support hh:mm:ss alarms.
    swCheckInterval = setInterval(checkSwAlarms, 1000);
    // Also check immediately
    checkSwAlarms();
}

const swFiredKeys = {};
let swLastMinute = null;

function checkSwAlarms() {
    const now = new Date();
    const hh = pad(now.getHours());
    const mm = pad(now.getMinutes());
    const ss = pad(now.getSeconds());
    const currentMinute = `${hh}:${mm}`;
    const currentTime = `${hh}:${mm}:${ss}`;
    const currentDay = now.getDay();

    // Purge old fired keys on minute rollover
    if (currentMinute !== swLastMinute) {
        swLastMinute = currentMinute;
        for (const k in swFiredKeys) {
            if (!k.endsWith('|' + currentMinute)) delete swFiredKeys[k];
        }
    }

    for (const alarm of swAlarms) {
        if (!alarm.enabled) continue;

        const parts = alarm.time.split(':');
        let match = false;
        if (parts.length === 2) {
            if (alarm.time === currentMinute && parseInt(ss) <= 30) match = true;
        } else if (parts.length === 3) {
            if (alarm.time === currentTime) match = true;
        }
        if (!match) continue;

        const hasDays = Array.isArray(alarm.days) && alarm.days.length > 0;
        if (hasDays && !alarm.days.includes(currentDay)) continue;

        const key = alarm.id + '|' + (parts.length === 2 ? currentMinute : currentTime);
        if (swFiredKeys[key]) continue;

        swFiredKeys[key] = true;
        showAlarmNotification(alarm);
        break;
    }
}

// ─── SHOW NOTIFICATION ───────────────────────────────
function showAlarmNotification(alarm) {
    // First check if there's an active focused client (page is visible)
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(clients => {
        const hasFocusedClient = clients.some(c => c.focused);

        // Always show OS notification (even if page is open — page will also show its own overlay)
        const title = `⏰ Alarm: ${alarm.name || 'Alarm'}`;
        const base = new URL(self.registration.scope).pathname;
        const options = {
            body: `Waktunya ${formatTime(alarm.time)} — ${alarm.name || 'Alarm'}`,
            icon: base + 'ippi.png',
            badge: base + 'ippi.png',
            tag: 'alarmpro-' + alarm.id,
            renotify: true,
            requireInteraction: true,   // stays until user interacts
            vibrate: [300, 100, 300, 100, 300],
            data: { alarmId: alarm.id, alarmTime: alarm.time, alarmName: alarm.name },
            actions: [
                { action: 'dismiss', title: '✖ Matikan' }
            ],
        };

        self.registration.showNotification(title, options).catch(err => {
            console.warn('[SW] showNotification failed:', err);
        });

        // Also notify any open clients so their in-app overlay shows too
        clients.forEach(client => {
            client.postMessage({ type: 'ALARM_FIRED', alarm });
        });
    });
}

// ─── NOTIFICATION CLICK ──────────────────────────────
self.addEventListener('notificationclick', event => {
    const notification = event.notification;
    const action = event.action;
    const alarm = notification.data;

    notification.close();

    event.waitUntil(
        self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(clients => {
            // Focus existing tab or open new one
            const base = new URL(self.registration.scope).pathname;
            const targetUrl = base;
            const existing = clients.find(c => c.url.endsWith(base) || c.url.includes(base + 'index.php') || c.url.includes(base + 'index.html'));

            const focusOrOpen = existing
                ? existing.focus().then(c => c.postMessage({ type: 'ALARM_ACTION', action, alarm }))
                : self.clients.openWindow(targetUrl).then(newClient => {
                    // Wait for the page to load, then send action
                    if (newClient) {
                        setTimeout(() => {
                            newClient.postMessage({ type: 'ALARM_ACTION', action, alarm });
                        }, 1500);
                    }
                });

            return focusOrOpen;
        })
    );
});

// ─── NOTIFICATION CLOSE ──────────────────────────────
self.addEventListener('notificationclose', event => {
    // User swiped away the notification — treat as dismiss
});

// ─── KEEP ALIVE TRICK ────────────────────────────────
// Respond to fetch events from our own keepalive pings
self.addEventListener('fetch', event => {
    if (event.request.url.includes('sw-keepalive')) {
        event.respondWith(new Response('ok', { headers: { 'Content-Type': 'text/plain' } }));
    }
});
