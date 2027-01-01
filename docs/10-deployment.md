## CI/CD and deployment

GitHub Actions runs the pipeline; only images built from a green main reach staging, and only a tagged release reaches production.

**On every pull request:**

1. Install with a pnpm cache, then lint, format check, typecheck and commitlint.
2. Unit tests and coverage for the services the PR touches (Turborepo affected).
3. Integration tests with Testcontainers.
4. Build Docker images for changed services; scan them with Trivy.
5. Start the whole stack with docker-compose and run the Cucumber acceptance suite and Playwright.
6. CodeQL, dependency review, npm audit and gitleaks; a preview of the Expo web build. A nightly job runs an OWASP ZAP baseline scan against staging.

**On merge to main:** build the images once, on ARM like the server, and test them; push those same images to GitHub Container Registry tagged with the commit SHA, deploy them to staging, run smoke tests and the acceptance suite against staging.

**On a release tag:** promote the same images to production after a manual approval on the production environment, then run smoke tests. Rollback means redeploying the previous tag.

**Mobile:** EAS Build for Android and iOS preview builds at each release, EAS Update for over-the-air updates; the web build is the main portfolio link.

**Secrets:** GitHub environment secrets for staging and production, never in the repo; secret scanning blocks pushes that contain one.

### Deployment: free, on one Oracle Cloud VM

v1.0.0 runs at no cost: Docker Compose on Oracle Cloud’s Always Free Arm VM for the backend, free tiers for everything else. k3s with Helm on the same VM can follow as v1.1.

| Part | Runs on | Free tier notes |
| --- | --- | --- |
| Gateway, 5 services, Kafka (KRaft), Redis, Caddy for HTTPS | Oracle Cloud Always Free Arm VM, about 2 CPUs and 12 GB RAM ([Oracle docs](https://docs.oracle.com/iaas/Content/FreeTier/resourceref.htm)) | Sign-up usually asks for a card as an identity check. Oracle can reclaim a VM that sits idle for about a week. |
| Databases | MongoDB Atlas free cluster, one database per service | Atlas runs a replica set, which the outbox transactions need. |
| Web build of the app | The same VM: Caddy serves it on the API’s own address | One address means no CORS and no extra account. Cloudflare Pages is the alternative if the portfolio link needs to outlive a server. |
| Docker images | GitHub Container Registry | Free for a public repo. |
| HTTPS hostname for the API | An sslip.io name made from the server’s IP address, with Caddy getting the certificate | Needs no account. The name changes if the server does. |
| Mobile builds | Expo EAS free plan | A limited number of builds a month, enough for release builds. |

- **Staging and production:** two separate Compose projects on the same VM, each with its own Kafka, Redis and databases. Staging runs with smaller memory limits.
- **How a deploy works:** once CI passes on main, GitHub Actions builds Arm images, connects over SSH and runs one script on the server, which pulls the images and runs docker compose up. Smoke and acceptance tests follow. GitHub’s key can run only that script, and only for commits on main.
- **Temporary server:** free A1 servers had no capacity, so staging runs on an A2, paid with trial credits until about January 30, 2027. `infra/server/setup.sh` rebuilds it on another server with one command.
- **Keeping the VM active:** the nightly load test and scheduled smoke tests give it regular work, which lowers the chance of it being reclaimed.
- **Not chosen:** Aiven’s free Kafka tier ([Aiven docs](https://aiven.io/docs/products/kafka/free-tier/kafka-free-tier)) has no card, but is capped at 5 topics, 2 partitions each, and powers off when idle; running Kafka on the VM avoids those limits.
