# ServiceNow Change Request Action

[![GitHub Super-Linter](https://github.com/id-unibe-ch/servicenow-action/actions/workflows/linter.yml/badge.svg)](https://github.com/id-unibe-ch/servicenow-action/actions/workflows/linter.yml)
[![CI](https://github.com/id-unibe-ch/servicenow-action/actions/workflows/ci.yml/badge.svg)](https://github.com/id-unibe-ch/servicenow-action/actions/workflows/ci.yml)
[![Check dist/](https://github.com/id-unibe-ch/servicenow-action/actions/workflows/check-dist.yml/badge.svg)](https://github.com/id-unibe-ch/servicenow-action/actions/workflows/check-dist.yml)
[![CodeQL](https://github.com/id-unibe-ch/servicenow-action/actions/workflows/codeql-analysis.yml/badge.svg)](https://github.com/id-unibe-ch/servicenow-action/actions/workflows/codeql-analysis.yml)

Use these GitHub Actions in your workflow to create a ServiceNow change request,
record when work starts and finishes, and transition a request to an available
state.

## Set up credentials

The actions use the GitHub organization secret `SERVICENOW_CREDENTIAL`. Make
sure the repository running the workflow can access this secret; ask an
organization or repository administrator if it is unavailable.

## Actions

### Create a change request

Reference the `create` action in a workflow. Replace the example details with
the information for your change:

```yaml
steps:
  - name: Create change request
    id: change
    uses: id-unibe-ch/servicenow-action/create@v1
    with:
      credentials: ${{ secrets.SERVICENOW_CREDENTIAL }}
      title: Scheduled maintenance
      description: Deploy the update
      type: Normal
      start_date: '2026-12-03 16:00:00'
      end_date: '2026-12-03 17:00:00'

  - name: Show created request
    env:
      CHANGE_NUMBER: ${{ steps.change.outputs.number }}
      CHANGE_STATE: ${{ steps.change.outputs.state }}
    run: echo "Created change request $CHANGE_NUMBER in state $CHANGE_STATE"
```

`title`, `description`, and `type` are required for a regular change. To create
a standard change from a template, provide `standard_change_template_id` instead
of `type`. The action returns the change request's `number` and `sys_id`; use
`sys_id` to refer to the request in subsequent actions. Its `state` output is
the current state name read back from ServiceNow after creation. Do not assume
the initial state is `New`: ServiceNow may advance it based on supplied fields,
including planned dates.

| Input                         | Required                         | Default       | Description                                   |
| ----------------------------- | -------------------------------- | ------------- | --------------------------------------------- |
| `credentials`                 | Yes                              |               | Organization secret in `user:password` format |
| `url`                         | No                               | Test instance | ServiceNow instance to use                    |
| `title`                       | Yes                              |               | Short description                             |
| `description`                 | Yes                              |               | Description; may contain HTML                 |
| `type`                        | Unless using a standard template |               | Change type                                   |
| `standard_change_template_id` | No                               |               | ID of the standard change template            |
| `configuration_item`          | No                               |               | Exact configuration item name                 |
| `competence_center`           | No                               |               | Competence center ID                          |
| `impact`                      | No                               | `3`           | Change impact                                 |
| `urgency`                     | No                               | `3`           | Change urgency                                |
| `justification`               | No                               |               | Reason for the change                         |
| `implementation_plan`         | No                               |               | Implementation plan                           |
| `risk_impact_analysis`        | No                               |               | Risk and impact analysis                      |
| `backout_plan`                | No                               |               | Backout plan                                  |
| `test_plan`                   | No                               |               | Test plan                                     |
| `start_date`                  | No                               |               | Planned start, `YYYY-MM-DD HH:mm:ss`          |
| `end_date`                    | No                               |               | Planned end, `YYYY-MM-DD HH:mm:ss`            |

If provided, `configuration_item` must match one ServiceNow configuration item
by its exact name. The action uses the matching item to populate the request.

### Start working on a change request

| Input         | Required | Default          | Description                                     |
| ------------- | -------- | ---------------- | ----------------------------------------------- |
| `credentials` | Yes      |                  | Organization secret in `user:password` format   |
| `url`         | No       | Test instance    | ServiceNow instance to use                      |
| `sys_id`      | Yes      |                  | ID of the change request to update              |
| `timestamp`   | No       | Current UTC time | Actual start time in UTC, `YYYY-MM-DD HH:mm:ss` |

### Finish working on a change request

| Input         | Required | Default          | Description                                      |
| ------------- | -------- | ---------------- | ------------------------------------------------ |
| `credentials` | Yes      |                  | Organization secret in `user:password` format    |
| `url`         | No       | Test instance    | ServiceNow instance to use                       |
| `sys_id`      | Yes      |                  | ID of the change request to update               |
| `timestamp`   | No       | Current UTC time | Actual finish time in UTC, `YYYY-MM-DD HH:mm:ss` |

### Transition a change request

`transition` moves the request to a state available for it in your ServiceNow
change process. State labels vary by request and instance; for example, a
Standard change may offer `Schedule` while a Normal change offers `Assess`. If
the requested state is unavailable, the action fails and lists the transitions
currently available for that specific request, or says when none are available.

| Input         | Required | Default       | Description                                           |
| ------------- | -------- | ------------- | ----------------------------------------------------- |
| `credentials` | Yes      |               | Organization secret in `user:password` format         |
| `url`         | No       | Test instance | ServiceNow instance to use                            |
| `sys_id`      | Yes      |               | ID of the change request to update                    |
| `state`       | Yes      |               | Target state label; must be available for the request |

The action's `state` output is the current state name read back from ServiceNow
after the transition.

## Full example

Use the `sys_id` output from the create step with the other actions:

```yaml
- name: Create change request
  id: change
  uses: id-unibe-ch/servicenow-action/create@v1
  with:
    credentials: ${{ secrets.SERVICENOW_CREDENTIAL }}
    title: Scheduled maintenance
    description: Deploy the update
    type: Normal

- name: Record implementation start
  uses: id-unibe-ch/servicenow-action/start@v1
  with:
    credentials: ${{ secrets.SERVICENOW_CREDENTIAL }}
    sys_id: ${{ steps.change.outputs.sys_id }}

# Run the deployment or other implementation steps here.

- name: Record implementation finish
  uses: id-unibe-ch/servicenow-action/finish@v1
  with:
    credentials: ${{ secrets.SERVICENOW_CREDENTIAL }}
    sys_id: ${{ steps.change.outputs.sys_id }}

- name: Transition change request
  id: transition
  uses: id-unibe-ch/servicenow-action/transition@v1
  with:
    credentials: ${{ secrets.SERVICENOW_CREDENTIAL }}
    sys_id: ${{ steps.change.outputs.sys_id }}
    state: Review

- name: Show current state
  env:
    CHANGE_STATE: ${{ steps.transition.outputs.state }}
  run: echo "Change request is in state $CHANGE_STATE"
```

`start` and `finish` record actual work times; they do not change the request's
state. Both accept an optional `timestamp` in UTC `YYYY-MM-DD HH:mm:ss` format.
If omitted, the current UTC time is used.

## Contributing and local testing

Contributions are welcome. You'll have the node version specified in
`.node_version`. For starters, it is easiest to use [devenv](https://devenv.sh).
Run `devenv shell` to install the pre-commit hooks. They check example
environment files, YAML, Markdown, GitHub Actions, JavaScript, and shell
scripts. Heavier checks remain in CI.

```bash
npm install
npm test
npm run bundle
```

To test an action locally, copy its example environment file and fill in the
test-instance credentials and inputs:

```bash
cp create/.env.example create/.env
cp start/.env.example start/.env
cp finish/.env.example finish/.env
cp transition/.env.example transition/.env
```

Run the relevant action:

```bash
npm run local-action
npm run local-action:start
npm run local-action:finish
npm run local-action:transition
```

Local runs contact the configured ServiceNow instance and can create or update
real change requests. Use a test instance and test credentials, and do not
commit `.env` files.
