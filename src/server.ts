import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  isMainModule,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';
import express from 'express';
import {join} from 'node:path';

import {DiscoveredTv} from './app/core/tv-protocol.engine';
import {
  connectToLanTv,
  disconnectFromLanTv,
  getLanNetworkInfo,
  probeSingleHost,
  scanLocalNetworkTvs,
  sendCommandToLanTv,
} from './server/lan-tv.service';

const browserDistFolder = join(import.meta.dirname, '../browser');

const app = express();
app.use(express.json({limit: '128kb'}));

const angularApp = new AngularNodeAppEngine();

/**
 * Real Local Wi-Fi LAN Discovery & Control API (100% offline, zero external cloud).
 */
app.get('/api/lan/info', (_req, res) => {
  res.json(getLanNetworkInfo());
});

app.post('/api/lan/scan', async (req, res) => {
  const subnet = typeof req.body?.subnet === 'string' ? req.body.subnet : undefined;
  const result = await scanLocalNetworkTvs(subnet);
  res.json(result);
});

app.post('/api/lan/probe', async (req, res) => {
  const ip = typeof req.body?.ip === 'string' ? req.body.ip.trim() : '';
  if (!ip) {
    res.status(400).json({error: 'IP is required'});
    return;
  }
  const device = await probeSingleHost(ip, 700);
  res.json({device});
});

app.post('/api/lan/connect', async (req, res) => {
  const device = req.body?.device as DiscoveredTv | undefined;
  if (!device?.ip || !device?.protocol) {
    res.status(400).json({status: 'error', message: 'Valid TV device payload required.'});
    return;
  }
  const result = await connectToLanTv(device);
  res.json(result);
});

app.post('/api/lan/command', async (req, res) => {
  const deviceId = typeof req.body?.deviceId === 'string' ? req.body.deviceId : '';
  const action = req.body?.action;
  if (!deviceId || !action) {
    res.status(400).json({ok: false, message: 'deviceId and action are required.'});
    return;
  }
  const result = await sendCommandToLanTv(deviceId, action);
  res.json(result);
});

app.post('/api/lan/disconnect', async (req, res) => {
  const deviceId = typeof req.body?.deviceId === 'string' ? req.body.deviceId : '';
  if (deviceId) {
    await disconnectFromLanTv(deviceId);
  }
  res.json({ok: true});
});

/**
 * Serve static files from /browser
 */
app.use(
  express.static(browserDistFolder, {
    maxAge: '1y',
    index: false,
    redirect: false,
  }),
);

/**
 * Handle all other requests by rendering the Angular application.
 */
app.use((req, res, next) => {
  angularApp
    .handle(req)
    .then((response) =>
      response ? writeResponseToNodeResponse(response, res) : next(),
    )
    .catch(next);
});

if (isMainModule(import.meta.url) || process.env['pm_id']) {
  const port = process.env['PORT'] || 4000;
  app.listen(port, (error) => {
    if (error) {
      throw error;
    }
    console.log(`Node Express server listening on http://localhost:${port}`);
  });
}

export const reqHandler = createNodeRequestHandler(app);
