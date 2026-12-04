# Create a GitHub Action Using JavaScript

[![GitHub Super-Linter](https://github.com/actions/javascript-action/actions/workflows/linter.yml/badge.svg)](https://github.com/actions/javascript-action/actions/workflows/linter.yml)
[![CI](https://github.com/actions/javascript-action/actions/workflows/ci.yml/badge.svg)](https://github.com/actions/javascript-action/actions/workflows/ci.yml)
[![Check dist/](https://github.com/actions/javascript-action/actions/workflows/check-dist.yml/badge.svg)](https://github.com/actions/javascript-action/actions/workflows/check-dist.yml)
[![CodeQL](https://github.com/actions/javascript-action/actions/workflows/codeql-analysis.yml/badge.svg)](https://github.com/actions/javascript-action/actions/workflows/codeql-analysis.yml)
[![Coverage](./badges/coverage.svg)](./badges/coverage.svg)

Use this template to bootstrap the creation of a JavaScript action. :rocket:

This template includes compilation support, tests, a validation workflow,
publishing, and versioning guidance.

If you are new, there's also a simpler introduction in the
[Hello world JavaScript action repository](https://github.com/actions/hello-world-javascript-action).

## Create Your Own Action

To create your own action, you can use this repository as a template! Just
follow the below instructions:

1. Click the **Use this template** button at the top of the repository
1. Select **Create a new repository**
1. Select an owner and name for your new repository
1. Click **Create repository**
1. Clone your new repository

> [!IMPORTANT]
>
> Make sure to remove or update the [`CODEOWNERS`](./CODEOWNERS) file! For
> details on how to use this file, see
> [About code owners](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners).

## Initial Setup

After you've cloned the repository to your local machine or codespace, you'll
need to perform some initial setup steps before you can develop your action.

> [!NOTE]
>
> You'll need to have a reasonably modern version of
> [Node.js](https://nodejs.org) handy (20.x or later should work!). If you are
> using a version manager like [`nodenv`](https://github.com/nodenv/nodenv) or
> [`fnm`](https://github.com/Schniz/fnm), this template has a `.node-version`
> file at the root of the repository that can be used to automatically switch to
> the correct version when you `cd` into the repository. Additionally, this
> `.node-version` file is used by GitHub Actions in any `actions/setup-node`
> actions.

1. :hammer_and_wrench: Install the dependencies

   ```bash
   npm install
   ```

1. :building_construction: Package the JavaScript for distribution

   ```bash
   npm run bundle
   ```

1. :white_check_mark: Run the tests

   ```bash
   $ npm test

   PASS  ./index.test.js
     ✓ throws invalid number (3ms)
     ✓ wait 500 ms (504ms)
     ✓ test runs (95ms)

   ...
   ```

## Update the Action Metadata

The [`action.yml`](action.yml) file defines metadata about your action, such as
input(s) and output(s). For details about this file, see
[Metadata syntax for GitHub Actions](https://docs.github.com/en/actions/creating-actions/metadata-syntax-for-github-actions).

When you copy this repository, update `action.yml` with the name, description,
inputs, and outputs for your action.

## Update the Action Code

The [`src/`](./src/) directory is the heart of your action! This contains the
source code that will be run when your action is invoked. You can replace the
contents of this directory with your own code.

There are a few things to keep in mind when writing your action code:

- Most GitHub Actions toolkit and CI/CD operations are processed asynchronously.
  In `main.js`, you will see that the action is run in an `async` function.

  ```javascript
  const core = require('@actions/core')
  //...

  async function run() {
    try {
      //...
    } catch (error) {
      core.setFailed(error.message)
    }
  }
  ```

  For more information about the GitHub Actions toolkit, see the
  [documentation](https://github.com/actions/toolkit/blob/main/README.md).

So, what are you waiting for? Go ahead and start customizing your action!

1. Create a new branch

   ```bash
   git checkout -b releases/v1
   ```

1. Replace the contents of `src/` with your action code
1. Add tests to `__tests__/` for your source code
1. Format, test, and build the action

   ```bash
   npm run all
   ```

   > This step is important! It will run [`rollup`](https://rollupjs.org/) to
   > build the final JavaScript action code with all dependencies included. If
   > you do not run this step, your action will not work correctly when it is
   > used in a workflow.

1. (Optional) Test your action locally

   The [`@github/local-action`](https://github.com/github/local-action) utility
   can be used to test your action locally. It is a simple command-line tool
   that "stubs" (or simulates) the GitHub Actions Toolkit. This way, you can run
   your JavaScript action locally without having to commit and push your changes
   to a repository.

   The `local-action` utility can be run in the following ways:
   - Visual Studio Code Debugger

     Make sure to review and, if needed, update
     [`.vscode/launch.json`](./.vscode/launch.json)

   - Terminal/Command Prompt

     ```bash
     # npx @github/local action <action-yaml-path> <entrypoint> <dotenv-file>
     npx @github/local-action . src/main.js .env
     ```

   You can provide a `.env` file to the `local-action` CLI to set environment
   variables used by the GitHub Actions Toolkit. For example, setting inputs and
   event payload data used by your action. For more information, see the example
   file, [`.env.example`](./.env.example), and the
   [GitHub Actions Documentation](https://docs.github.com/en/actions/learn-github-actions/variables#default-environment-variables).

1. Commit your changes

   ```bash
   git add .
   git commit -m "My first action is ready!"
   ```

1. Push them to your repository

   ```bash
   git push -u origin releases/v1
   ```

1. Create a pull request and get feedback on your action
1. Merge the pull request into the `main` branch

Your action is now published! :rocket:

For information about versioning your action, see
[Versioning](https://github.com/actions/toolkit/blob/main/docs/action-versioning.md)
in the GitHub Actions toolkit.

## Validate the Action

You can now validate the action by referencing it in a workflow file. For
example, [`ci.yml`](./.github/workflows/ci.yml) demonstrates how to reference an
action in the same repository.

```yaml
steps:
  - name: Checkout
    id: checkout
    uses: actions/checkout@v4

  - name: Test Local Action
    id: test-action
    uses: ./
    with:
      credentials: ${{ secrets.ENDPOINT_CREDENTIALS }}
      title: Scheduled maintenance
      description: Deploy the update
      type: Normal
      start_date: '2026-12-03 16:00:00'
      end_date: '2026-12-03 17:00:00'

  - name: Use created change
    env:
      CHANGE_NUMBER: ${{ steps.test-action.outputs.number }}
      CHANGE_SYS_ID: ${{ steps.test-action.outputs.sys_id }}
    run: echo "Created $CHANGE_NUMBER ($CHANGE_SYS_ID)"
```

For example workflow runs, check out the
[Actions tab](https://github.com/actions/javascript-action/actions)! :rocket:

## Usage

After testing, you can create version tag(s) that developers can use to
reference different stable versions of your action. For more information, see
[Versioning](https://github.com/actions/toolkit/blob/main/docs/action-versioning.md)
in the GitHub Actions toolkit.

To include the action in a workflow in another repository, you can use the
`uses` syntax with the `@` symbol to reference a specific branch, tag, or commit
hash.

```yaml
steps:
  - name: Checkout
    id: checkout
    uses: actions/checkout@v4

  - name: Test Local Action
    id: test-action
    uses: actions/javascript-action@v1 # Commit with the `v1` tag
    with:
      credentials: ${{ secrets.ENDPOINT_CREDENTIALS }}
      url: https://serviceportaltest.unibe.ch
      title: Scheduled maintenance
      description: Deploy the update
      type: Normal
```

### Inputs

| Input                         | Required         | Default                              | Description                                             |
| ----------------------------- | ---------------- | ------------------------------------ | ------------------------------------------------------- |
| `credentials`                 | yes              |                                      | HTTP Basic credentials as `user:password`; use a secret |
| `url`                         | no               | `https://serviceportaltest.unibe.ch` | ServiceNow instance base URL                            |
| `title`                       | yes              |                                      | Change short description                                |
| `description`                 | yes              |                                      | Change description; may contain HTML                    |
| `standard_change_template_id` | no               |                                      | Template ID for the standard change endpoint            |
| `type`                        | without template |                                      | Change type; passed through without validation          |
| `configuration_item`          | no               |                                      | Exact `cmdb_ci` name; resolved to `sys_id`              |
| `competence_center`           | no               |                                      | Competence center `sys_id`; sent as-is                  |
| `impact`                      | no               | `3`                                  | Change impact                                           |
| `urgency`                     | no               | `3`                                  | Change urgency                                          |
| `justification`               | no               |                                      | Change justification                                    |
| `implementation_plan`         | no               |                                      | Implementation plan                                     |
| `risk_impact_analysis`        | no               |                                      | Risk and impact analysis                                |
| `backout_plan`                | no               |                                      | Backout plan                                            |
| `test_plan`                   | no               |                                      | Test plan                                               |
| `start_date`                  | no               |                                      | Planned start date in `Y-m-d H:i:s` format              |
| `end_date`                    | no               |                                      | Planned end date in `Y-m-d H:i:s` format                |

Without a template, the action POSTs to `/api/sn_chg_rest/v1/change` and
requires `type`. With `standard_change_template_id`, it POSTs to
`/api/sn_chg_rest/v1/change/standard/{standard_change_template_id}` and sends
`type: "Standard"` regardless of the `type` input. The template ID is encoded in
the URL, not sent in the body.

When `configuration_item` is provided, an authenticated GET to
`/api/now/table/cmdb_ci` looks up its exact `name`. The POST body receives the
matching `sys_id` as `cmdb_ci`; ServiceNow derives the assignment group from it.
A missing, ambiguous or invalid lookup fails the step before POST; an absent
input skips the lookup and omits the field. `competence_center` is not looked
up; its `sys_id` is sent as `u_competence_center`. Other unprovided optional
fields are omitted, except `impact` and `urgency`, which default to `3`. The
body maps `title` to `short_description` and `description` to
`u_description_html`; other provided fields use their input names:

```json
{
  "u_description_html": "Deploy the update",
  "short_description": "Scheduled maintenance",
  "type": "Normal",
  "impact": "3",
  "urgency": "3"
}
```

The step fails if the response status is not 2xx. It also fails if the response
does not contain a valid `result.sys_id` and nonempty `result.number`. The
action uses the `value` of each field when ServiceNow returns a field object
with `display_value` and `value`. On success, it exposes `sys_id` and `number`
as step outputs for subsequent steps, as shown above.

To see the target endpoint, JSON request body and parsed response body in the
workflow logs, enable
[step debug logging](https://docs.github.com/en/actions/how-tos/monitor-workflows/enable-debug-logging)
by setting `ACTIONS_STEP_DEBUG` to `true` as a repository variable or secret.
The authentication header is not included in these debug messages. Avoid putting
sensitive data in change-request fields when enabling debug logging.

## Dependency License Management

This template includes a GitHub Actions workflow,
[`licensed.yml`](./.github/workflows/licensed.yml), that uses
[Licensed](https://github.com/licensee/licensed) to check for dependencies with
missing or non-compliant licenses. This workflow is initially disabled. To
enable the workflow, follow the below steps.

1. Open [`licensed.yml`](./.github/workflows/licensed.yml)
1. Uncomment the following lines:

   ```yaml
   # pull_request:
   #   branches:
   #     - main
   # push:
   #   branches:
   #     - main
   ```

1. Save and commit the changes

Once complete, this workflow will run any time a pull request is created or
changes pushed directly to `main`. If the workflow detects any dependencies with
missing or non-compliant licenses, it will fail the workflow and provide details
on the issue(s) found.

### Updating Licenses

Whenever you install or update dependencies, you can use the Licensed CLI to
update the licenses database. To install Licensed, see the project's
[Readme](https://github.com/licensee/licensed?tab=readme-ov-file#installation).

To update the cached licenses, run the following command:

```bash
licensed cache
```

To check the status of cached licenses, run the following command:

```bash
licensed status
```
