// The fork's default settings. These are added after Firefox's own defaults.
//
// Each one is only a default, so you can still change it in about:config. To bring
// something back for good, delete its line and build again.

// ---- AI ----
// Turns off every AI feature that Firefox's own master switch covers, then the ones around it.
pref("browser.ai.control.default", "blocked");
// Page translation runs on your computer and is worth keeping.
pref("browser.ai.control.translations", "available");
pref("browser.ml.enable", false);
pref("browser.ml.chat.enabled", false);
pref("browser.ml.chat.menu", false);
pref("browser.ml.chat.page", false);
pref("browser.ml.chat.shortcuts", false);
pref("browser.ml.chat.sidebar", false);
pref("browser.ml.linkPreview.enabled", false);
pref("browser.preferences.aiControls", false);
pref("browser.search.visualSearch.featureGate", false);
pref("browser.smartwindow.enabled", false);
pref("browser.smartwindow.agent.enabled", false);
pref("browser.smartwindow.agent.toolbar.enabled", false);
pref("browser.smartwindow.autoTabGrouping.enabled", false);
pref("browser.smartwindow.smartformfill.enabled", false);
pref("browser.tabs.groups.smart.enabled", false);
pref("browser.tabs.groups.smart.userEnabled", false);

// ---- Usage data, studies and crash reports ----
pref("datareporting.healthreport.uploadEnabled", false);
pref("datareporting.policy.dataSubmissionEnabled", false);
pref("datareporting.usage.uploadEnabled", false);
pref("toolkit.telemetry.server", "");
pref("toolkit.telemetry.unified", false);
pref("toolkit.telemetry.archive.enabled", false);
pref("toolkit.telemetry.bhrPing.enabled", false);
pref("toolkit.telemetry.firstShutdownPing.enabled", false);
pref("toolkit.telemetry.newProfilePing.enabled", false);
pref("toolkit.telemetry.shutdownPingSender.enabled", false);
pref("toolkit.telemetry.dap.leader.url", "");
pref("toolkit.telemetry.dap.helper.url", "");
pref("identity.fxaccounts.telemetry.clientAssociationPing.enabled", false);
pref("identity.fxaccounts.telemetry.clientInfoPing.enabled", false);
pref("browser.search.serpEventTelemetryCategorization.enabled", false);
pref("app.normandy.enabled", false);
pref("app.shield.optoutstudies.enabled", false);
pref("nimbus.rollouts.enabled", false);
pref("nimbus.telemetry.targetingContextEnabled", false);
pref("breakpad.reportURL", "");
// Asking a Mozilla server which country you're in.
pref("browser.region.network.url", "");
pref("browser.region.update.enabled", false);

// ---- Welcome screens, promotions and nagging ----
pref("browser.aboutwelcome.enabled", false);
pref("browser.preonboarding.enabled", false);
pref("termsofuse.bypassNotification", true);
pref("datareporting.policy.dataSubmissionPolicyBypassNotification", true);
pref("browser.startup.homepage_override.mstone", "ignore");
pref("startup.homepage_welcome_url", "");
pref("startup.homepage_override_url", "");
pref("browser.shell.checkDefaultBrowser", false);
pref("browser.uitour.enabled", false);
pref("browser.newtabpage.activity-stream.asrouter.userprefs.cfr.addons", false);
pref("browser.newtabpage.activity-stream.asrouter.userprefs.cfr.features", false);
pref("browser.newtabpage.activity-stream.asrouter.providers.cfr", "{}");
pref("browser.newtabpage.activity-stream.asrouter.providers.message-groups", "{}");
pref("browser.newtabpage.activity-stream.asrouter.providers.messaging-experiments", "{}");
pref("browser.newtabpage.activity-stream.asrouter.providers.onboarding", "{}");
pref("browser.contentblocking.report.hide_vpn_banner", true);
pref("browser.contentblocking.report.lockwise.enabled", false);
pref("browser.contentblocking.report.monitor.enabled", false);
pref("browser.contentsharing.enabled", false);
pref("browser.discovery.enabled", false);
pref("browser.ipProtection.enabled", false);
pref("browser.preferences.moreFromMozilla", false);
pref("browser.promo.pin.enabled", false);
pref("browser.promo.relay.enabled", false);
pref("browser.vpn_promo.enabled", false);
pref("extensions.getAddons.showPane", false);
pref("extensions.htmlaboutaddons.recommendations.enabled", false);
pref("signon.firefoxRelay.feature", "disabled");

// ---- Address bar ----
// Keep your history, bookmarks, open tabs and search suggestions. Drop the rest.
pref("browser.urlbar.quicksuggest.enabled", false);
pref("browser.urlbar.quicksuggest.online.available", false);
pref("browser.urlbar.quicksuggest.online.enabled", false);
pref("browser.urlbar.suggest.addons", false);
pref("browser.urlbar.suggest.amp", false);
pref("browser.urlbar.suggest.importantDates", false);
pref("browser.urlbar.suggest.mdn", false);
pref("browser.urlbar.suggest.quickactions", false);
pref("browser.urlbar.suggest.realtimeOptIn", false);
pref("browser.urlbar.suggest.sports", false);
pref("browser.urlbar.suggest.temporal", false);
pref("browser.urlbar.suggest.topsites", false);
pref("browser.urlbar.suggest.trending", false);
pref("browser.urlbar.suggest.weather", false);
pref("browser.urlbar.suggest.wikipedia", false);
pref("browser.urlbar.suggest.yelp", false);
pref("browser.urlbar.suggest.yelpRealtime", false);
pref("browser.urlbar.trending.featureGate", false);

// ---- New tab page ----
// Ours is built in, so don't ask whether an extension may change the page.
pref("extensions.installedDistroAddon.browser-new-tab-page@local", true);

// ---- Look ----
sticky_pref("browser.uidensity", 1);
pref("browser.compactmode.show", true);
// The bookmarks bar shows on new tabs and hides on every other page.
pref("browser.toolbars.bookmarks.visibility", "newtab");
