// Writes the pipelines in the lesson "Run tests in a pipeline", from the commands that CI runs for the same example.
const SETUP = {
  dotnet: { github: ['actions/setup-dotnet@v6', 'dotnet-version', '10.0.x'], azure: ['UseDotNet@2', 'version', '10.0.x'] },
  java: { github: ['actions/setup-java@v6', 'java-version', '21', 'distribution: temurin'], azure: ['JavaToolInstaller@1', 'versionSpec', '21', 'jdkArchitectureOption: x64', 'jdkSourceOption: PreInstalled'] },
  python: { github: ['actions/setup-python@v7', 'python-version', '3.13'], azure: ['UsePythonVersion@0', 'versionSpec', '3.13'] },
  node: { github: ['actions/setup-node@v7', 'node-version', '22'], azure: ['UseNode@1', 'version', '22.x'] },
};
const lines = (items, indent) => items.join(`\n${' '.repeat(indent)}`);

function github({ install, smoke, all, report, runtime }) {
  const [action, key, version, ...more] = SETUP[runtime].github;
  const job = (name, when, command, minutes) => `  ${name}:
    if: github.event_name ${when} 'schedule'
    runs-on: ubuntu-latest
    timeout-minutes: ${minutes}
    steps:
      - uses: actions/checkout@v7
      - uses: ${action}
        with:
          ${lines([`${key}: '${version}'`, ...more], 10)}
${install.map((line) => `      - run: ${line.includes(': ') || line.includes('"') ? `|\n          ${line}` : line}`).join('\n')}
      - run: ${command}
      # Keep the evidence, also when the tests fail.
      - uses: actions/upload-artifact@v7
        if: \${{ !cancelled() }}
        with:
          name: test-report
          path: ${report}
          if-no-files-found: ignore`;
  return `# Save as .github/workflows/tests.yml
name: Tests
on:
  pull_request:
  schedule:
    - cron: '0 6 * * 1-5' # 06:00 UTC, Monday to Friday

env:
  BASE_URL: \${{ vars.BASE_URL }} # The test environment's address

jobs:
  # Fast checks on every pull request.
${job('smoke', '!=', smoke, 15)}

  # Everything, every weekday morning.
${job('regression', '==', all, 60)}`;
}

function azure({ install, smoke, all, report, runtime }) {
  const [task, key, version, ...more] = SETUP[runtime].azure;
  const command = (line) => `  - script: ${/[:"#]/.test(line) ? `|\n      ${line}` : line}`;
  return `# Save as azure-pipelines.yml, then create a variable named TEST_URL
trigger: none
pr: [main] # For Azure Repos, add a build validation policy to main instead
schedules:
  - cron: '0 6 * * 1-5' # 06:00 UTC, Monday to Friday
    displayName: Full regression
    branches: { include: [main] }
    always: true

pool: { vmImage: ubuntu-latest }
variables:
  BASE_URL: $(TEST_URL)

steps:
  - task: ${task}
    inputs:
      ${lines([`${key}: '${version}'`, ...more], 6)}
${install.map(command).join('\n')}
${command(smoke)}
    displayName: Smoke tests
    condition: and(succeeded(), ne(variables['Build.Reason'], 'Schedule'))
${command(all)}
    displayName: Full regression
    condition: and(succeeded(), eq(variables['Build.Reason'], 'Schedule'))
  # Keep the evidence, also when the tests fail.
  - publish: ${report}
    artifact: test-report
    condition: succeededOrFailed()
    continueOnError: true`;
}

function gitlab({ install, smoke, all, report, image, tool }) {
  const quoted = (line) => (/[:"#]/.test(line) ? `'${line}'` : line);
  const place = !image ? `  tags: [chrome] # ${tool} needs a runner that has Chrome and your language installed`
    : image.startsWith('cypress/') ? `  image:\n    name: ${image}\n    entrypoint: ['']` : `  image: ${image}`;
  return `# Save as .gitlab-ci.yml, then add BASE_URL under Settings > CI/CD > Variables
# and a schedule under Build > Pipeline schedules.
.tests:
${place}
  before_script:
${install.map((line) => `    - ${quoted(line)}`).join('\n')}
  artifacts: # Keep the evidence, also when the tests fail.
    when: always
    paths: [${report}]
    expire_in: 2 weeks

# Fast checks on every merge request.
smoke:
  extends: .tests
  rules:
    - if: $CI_PIPELINE_SOURCE == "merge_request_event"
  script:
    - ${quoted(smoke)}

# Everything, on the schedule.
regression:
  extends: .tests
  rules:
    - if: $CI_PIPELINE_SOURCE == "schedule"
  script:
    - ${quoted(all)}`;
}

function jenkins({ install, smoke, all, report, image, tool }) {
  const agent = !image ? `  agent { label 'chrome' } // ${tool} needs an agent that has Chrome and your language installed`
    : `  agent {
    docker {
      image '${image}'
      args '--ipc=host -u root${image.startsWith('cypress/') ? ' --entrypoint=' : ''}'
    }
  }`;
  const sh = (command) => `sh '${command}'`;
  return `// Save as Jenkinsfile
pipeline {
${agent}
  triggers { cron('H 6 * * 1-5') }
  environment { BASE_URL = 'https://test.example.com' } // Your test environment
  options { timeout(time: 1, unit: 'HOURS') }
  stages {
    stage('Install') {
      steps {
        ${lines(install.map(sh), 8)}
      }
    }
    stage('Smoke') {
      when { not { triggeredBy 'TimerTrigger' } }
      steps { ${sh(smoke)} }
    }
    stage('Regression') {
      when { triggeredBy 'TimerTrigger' }
      steps { ${sh(all)} }
    }
  }
  post {
    // Keep the evidence, also when the tests fail.
    always { archiveArtifacts artifacts: '${report}/**', allowEmptyArchive: true }
  }
}`;
}

export const PIPELINES = { 'GitHub Actions': github, 'Azure Pipelines': azure, GitLab: gitlab, Jenkins: jenkins };
