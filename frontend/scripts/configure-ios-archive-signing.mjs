import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import xcode from 'xcode'

const [team, appProfile, shareProfile] = process.argv.slice(2)
if (!/^[A-Z0-9]{10}$/.test(team ?? '') || !appProfile || !shareProfile) {
  throw new Error('Expected the Apple team and both distribution profile names')
}

const projectPath = fileURLToPath(new URL('../ios/App/App.xcodeproj/project.pbxproj', import.meta.url))
const project = xcode.project(projectPath)
project.parseSync()
const { PBXNativeTarget, XCConfigurationList, XCBuildConfiguration } = project.hash.project.objects

for (const [targetName, profile] of [['App', appProfile], ['MizanShare', shareProfile]]) {
  const target = Object.values(PBXNativeTarget).find((entry) => entry?.isa === 'PBXNativeTarget' && entry.name?.replace(/^"|"$/g, '') === targetName)
  const ids = target && XCConfigurationList[target.buildConfigurationList]?.buildConfigurations
  const release = ids?.map(({ value }) => XCBuildConfiguration[value]).find((config) => config.name === 'Release')
  if (!release) throw new Error(`Missing Release build configuration for ${targetName}`)
  Object.assign(release.buildSettings, {
    CODE_SIGN_STYLE: 'Manual',
    CODE_SIGN_IDENTITY: '"Apple Distribution"',
    DEVELOPMENT_TEAM: team,
    PROVISIONING_PROFILE_SPECIFIER: JSON.stringify(profile),
  })
}

writeFileSync(projectPath, project.writeSync())
