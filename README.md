
# pipelines-javascript-docker

A sample Node.js + Express application demonstrating a complete CI/CD pipeline using **Azure Pipelines**, **Docker**, and **Kubernetes (AKS)**. It covers building a container image, pushing it to Azure Container Registry, and deploying to a Kubernetes cluster — including automatic preview environments for pull requests.

## Repository Structure

```
pipelines-javascript-docker/
├── app/
│   ├── server.js          # Express HTTP server (port 8080, single GET /)
│   ├── package.json       # npm manifest — only dependency is express
│   ├── package-lock.json
│   ├── Dockerfile         # node:8 image, npm ci --only=production
│   └── .dockerignore
├── manifests/
│   ├── deployment.yml     # Kubernetes Deployment (1 replica)
│   └── service.yml        # Kubernetes LoadBalancer Service (port 8080)
├── azure-pipelines.yml    # Two-stage CI/CD pipeline definition
├── LICENSE                # Creative Commons 4.0 (documentation)
└── LICENSE-CODE           # MIT (code)
```

## CI/CD Pipeline

The `azure-pipelines.yml` defines two stages that run on every push to `master` or on pull requests:

```
Commit / PR
    │
    ▼
[Stage: Build]
  • docker build -f app/Dockerfile
  • docker push → agoracicdcontainerregistry.azurecr.io
  • Upload manifests/ as pipeline artifact
    │
    ├── master branch ──► [Deploy: Production]
    │                       namespace: default
    │
    └── pull request  ──► [Deploy: PR Preview]
                            namespace: review-app-<PR_ID>
                            Posts preview URL as PR comment
```

**Key pipeline variables:**

| Variable | Value |
|---|---|
| Container registry | `agoracicdcontainerregistry.azurecr.io` |
| Image repository | `pcarreiraspipelinesjavascriptdocker` |
| Image tag | Azure Pipelines build ID |
| Agent pool | `ubuntu-latest` |

## Running Locally

**Without Docker:**
```bash
cd app
npm install
npm start
# Server listening at http://0.0.0.0:8080
```

**With Docker:**
```bash
docker build -t my-app ./app
docker run -p 8080:8080 my-app
# curl http://localhost:8080  →  Hello world again!
```

---

# Contributing

This project welcomes contributions and suggestions.  Most contributions require you to agree to a
Contributor License Agreement (CLA) declaring that you have the right to, and actually do, grant us
the rights to use your contribution. For details, visit https://cla.microsoft.com.

When you submit a pull request, a CLA-bot will automatically determine whether you need to provide
a CLA and decorate the PR appropriately (e.g., label, comment). Simply follow the instructions
provided by the bot. You will only need to do this once across all repos using our CLA.

This project has adopted the [Microsoft Open Source Code of Conduct](https://opensource.microsoft.com/codeofconduct/).
For more information see the [Code of Conduct FAQ](https://opensource.microsoft.com/codeofconduct/faq/) or
contact [opencode@microsoft.com](mailto:opencode@microsoft.com) with any additional questions or comments.

# Legal Notices

Microsoft and any contributors grant you a license to the Microsoft documentation and other content
in this repository under the [Creative Commons Attribution 4.0 International Public License](https://creativecommons.org/licenses/by/4.0/legalcode),
see the [LICENSE](LICENSE) file, and grant you a license to any code in the repository under the [MIT License](https://opensource.org/licenses/MIT), see the
[LICENSE-CODE](LICENSE-CODE) file.

Microsoft, Windows, Microsoft Azure and/or other Microsoft products and services referenced in the documentation
may be either trademarks or registered trademarks of Microsoft in the United States and/or other countries.
The licenses for this project do not grant you rights to use any Microsoft names, logos, or trademarks.
Microsoft's general trademark guidelines can be found at http://go.microsoft.com/fwlink/?LinkID=254653.

Privacy information can be found at https://privacy.microsoft.com/en-us/

Microsoft and any contributors reserve all other rights, whether under their respective copyrights, patents,
or trademarks, whether by implication, estoppel or otherwise.
