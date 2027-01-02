import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import xcode from 'xcode'
import plist from 'simple-plist'

const base = new URL('../ios/App/', import.meta.url)
const path = (relative) => fileURLToPath(new URL(relative, base))
const project = xcode.project(path('App.xcodeproj/project.pbxproj')); project.parseSync()
const objects = project.hash.project.objects
const unquote = (value) => String(value ?? '').replace(/^"|"$/g, '')
const { version } = JSON.parse(readFileSync(path('../../package.json'), 'utf8'))
const android = readFileSync(path('../../android/app/build.gradle'), 'utf8')
const androidBuild = android.match(/^\s*versionCode (\d+)\s*$/m)?.[1]
assert.match(androidBuild ?? '', /^[1-9]\d*$/)
assert.equal(android.match(/^\s*versionName "([^"]+)"\s*$/m)?.[1], version)
const targets = Object.entries(objects.PBXNativeTarget).filter(([, value]) => value?.isa === 'PBXNativeTarget')
const app = targets.find(([, value]) => unquote(value.name) === 'App')
const share = targets.find(([, value]) => unquote(value.name) === 'MizanShare')
assert.ok(app && share, 'App and MizanShare must be real native targets')
const [appId, appTarget] = app, [shareId, shareTarget] = share
assert.equal(unquote(shareTarget.productType), 'com.apple.product-type.app-extension')
assert.ok(appTarget.dependencies.some(({ value }) => objects.PBXTargetDependency[value]?.target === shareId), 'App must explicitly depend on extension')
const copiedProducts = appTarget.buildPhases.flatMap(({ value }) => objects.PBXCopyFilesBuildPhase?.[value]?.dstSubfolderSpec === 13 ? objects.PBXCopyFilesBuildPhase[value].files : [])
assert.ok(copiedProducts.some(({ value }) => objects.PBXBuildFile[value].fileRef === shareTarget.productReference), 'App must embed the built extension product')
const group = 'group.com.faraday.followfinance'
for (const [targetId, target, infoFile, entitlementsFile] of [
  [appId, appTarget, 'App/Info.plist', 'App/App.entitlements'],
  [shareId, shareTarget, 'ShareExtension/Info.plist', 'ShareExtension/ShareExtension.entitlements'],
]) {
  const info = plist.readFileSync(path(infoFile)), entitlements = plist.readFileSync(path(entitlementsFile))
  assert.equal(info.MizanAppGroup, group)
  assert.equal(info.CFBundleShortVersionString, '$(MARKETING_VERSION)')
  assert.equal(info.CFBundleVersion, '$(CURRENT_PROJECT_VERSION)')
  assert.deepEqual(entitlements['com.apple.security.application-groups'], [group])
  if (targetId === appId) {
    assert.deepEqual(entitlements['com.apple.developer.applesignin'], ['Default'])
    assert.equal(entitlements['com.apple.developer.devicecheck.appattest-environment'], 'production')
    assert.equal(info.ITSAppUsesNonExemptEncryption, false)
    assert.ok(existsSync(path('App/Native/PrivacyInfo.xcprivacy')), 'App Store privacy manifest must exist in synchronized Native folder')
    const manifest = plist.readFileSync(path('App/Native/PrivacyInfo.xcprivacy'))
    assert.equal(manifest.NSPrivacyTracking, false)
    assert.deepEqual(manifest.NSPrivacyTrackingDomains, [])
    assert.ok(manifest.NSPrivacyCollectedDataTypes.every(({ NSPrivacyCollectedDataTypeTracking }) => NSPrivacyCollectedDataTypeTracking === false))
  }
  const configurations = objects.XCConfigurationList[target.buildConfigurationList].buildConfigurations
  for (const { value } of configurations) {
    const settings = objects.XCBuildConfiguration[value].buildSettings
    assert.equal(unquote(settings.CODE_SIGN_ENTITLEMENTS), entitlementsFile)
    assert.equal(unquote(settings.MARKETING_VERSION), version)
    assert.equal(unquote(settings.CURRENT_PROJECT_VERSION), androidBuild)
    assert.equal(unquote(settings.PRODUCT_BUNDLE_IDENTIFIER), targetId === appId ? 'com.faraday.followfinance' : 'com.faraday.followfinance.share')
    if (targetId === shareId) assert.equal(settings.APPLICATION_EXTENSION_API_ONLY, 'YES')
  }
  const groups = target.fileSystemSynchronizedGroups.map(({ value }) => objects.PBXFileSystemSynchronizedRootGroup[value])
  assert.ok(groups.some((entry) => unquote(entry.path) === 'Shared'), 'Both targets must compile the same inbox source')
  assert.ok(groups.every((entry) => existsSync(path(unquote(entry.path)))), 'Synchronized source folders must exist')
}
const extensionInfo = plist.readFileSync(path('ShareExtension/Info.plist'))
assert.equal(extensionInfo.NSExtension.NSExtensionPointIdentifier, 'com.apple.share-services')
assert.ok(extensionInfo.NSExtension.NSExtensionAttributes.NSExtensionActivationRule.includes('com.adobe.pdf'))
assert.ok(!extensionInfo.NSExtension.NSExtensionAttributes.NSExtensionActivationRule.includes('TRUEPREDICATE'))
const appInfo = plist.readFileSync(path('App/Info.plist'))
assert.ok(appInfo.CFBundleDocumentTypes.some((entry) => entry.LSItemContentTypes.includes('com.adobe.pdf')))
assert.ok(appInfo.CFBundleURLTypes?.some((entry) => entry.CFBundleURLSchemes?.includes('neta')), 'App must register the neta:// URL scheme for share handoff')
const config = JSON.parse(readFileSync(path('App/capacitor.config.json'), 'utf8'))
const swift = readFileSync(path('CapApp-SPM/Package.swift'), 'utf8')
assert.ok(!swift.includes('node_modules/@capacitor-firebase/app-check'), 'The vendor app-check path shadows the Google Swift package identity')
if (existsSync(path('App/GoogleService-Info.plist'))) {
  const firebase = plist.readFileSync(path('App/GoogleService-Info.plist'))
  assert.ok(existsSync(path('Firebase/GoogleService-Info.plist')), 'Firebase must be copied into a synchronized resource folder')
  assert.ok(appTarget.fileSystemSynchronizedGroups.some(({ value }) => unquote(objects.PBXFileSystemSynchronizedRootGroup[value].path) === 'Firebase'))
  assert.ok(appInfo.CFBundleURLTypes.some((entry) => entry.CFBundleURLSchemes.includes(firebase.REVERSED_CLIENT_ID)))
  const vendor = '../../node_modules/@capacitor-firebase/app-check'
  const { version: pluginVersion } = JSON.parse(readFileSync(path(`${vendor}/package.json`), 'utf8'))
  const alias = `Packages/${pluginVersion}/CapacitorFirebaseAppCheck`
  assert.ok(swift.includes(`.package(name: "CapacitorFirebaseAppCheck", path: "${alias}")`))
  assert.ok(swift.includes('.product(name: "CapacitorFirebaseAppCheck", package: "CapacitorFirebaseAppCheck")'))
  assert.ok(config.packageClassList.includes('FirebaseAppCheckPlugin'))
  const stage = `CapApp-SPM/${alias}`
  assert.deepEqual(readFileSync(path(`${stage}/Package.swift`)), readFileSync(path(`${vendor}/Package.swift`)))
  assert.deepEqual(readdirSync(path(`${stage}/ios/Plugin`)).sort(), readdirSync(path(`${vendor}/ios/Plugin`)).sort())
} else {
  assert.ok(!config.packageClassList.includes('FirebaseAuthenticationPlugin'), 'Missing Firebase config must not crash offline startup')
  assert.ok(!config.packageClassList.includes('FirebaseAppCheckPlugin') && !swift.includes('CapacitorFirebaseAppCheck'), 'Offline builds must omit native App Check')
}
assert.ok(readdirSync(path('Shared')).includes('SharedPdfInbox.swift'))
assert.ok(readdirSync(path('Shared')).includes('SharedPdfGeneration.swift'))
console.log('iOS target graph, embedded extension, App Groups, PDF activation, document opening and optional Firebase resources validated.')
