# horizon-post-service

Posts, the news feed, likes, comments and shares for Horizon, our university social network.

This is the starting point: the service runs and answers `/health`. We build the rest card by card on [our board](https://github.com/orgs/abderrahmen-org/projects/1).

## Run it

```bash
npm install
npm test
```

The tests don't need a database. The service itself needs MongoDB, Redis and `JWT_SECRET`, so run it with the rest of Horizon, as [horizon-infra](https://github.com/abderrahmen-org/horizon-infra) explains.

After every merge, CI publishes the Docker image `ghcr.io/abderrahmen-org/horizon-post-service`, with the tags `latest` and the commit it was built from.

## What it has to do

The requests, the answers and the settings are agreed in [API.md](https://github.com/abderrahmen-org/horizon-infra/blob/main/docs/API.md).
