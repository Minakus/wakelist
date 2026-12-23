// Author: Minakus
// Every setting listed on https://git-scm.com/docs/git-config, made by tools/git_names.js on 2026-12-23.
// A setting that is not here goes to "Could not check", because it could name a program.
(globalThis.Wakelist ??= {}).gitKnown = `
add.ignore-errors add.ignoreerrors advice.* alias.* alias.*.command am.keepcr am.messageid am.threeway apply.ignorewhitespace apply.whitespace
attr.tree author.email author.name bitmappseudomerge.*.decay bitmappseudomerge.*.maxmerges bitmappseudomerge.*.pattern bitmappseudomerge.*.samplerate
bitmappseudomerge.*.stablesize bitmappseudomerge.*.stablethreshold bitmappseudomerge.*.threshold blame.blankboundary blame.coloring blame.date
blame.ignorerevsfile blame.markignoredlines blame.markunblamablelines blame.showemail blame.showroot branch.*.deletemerged branch.*.description
branch.*.merge branch.*.mergeoptions branch.*.pushremote branch.*.rebase branch.*.remote branch.autosetupmerge branch.autosetuprebase branch.sort
browser.*.cmd browser.*.path bundle.* bundle.*.* bundle.*.uri bundle.heuristic bundle.mode bundle.version checkout.defaultremote checkout.guess
checkout.thresholdforparallelism checkout.workers clean.requireforce clone.defaultremotename clone.filtersubmodules clone.rejectshallow color.advice
color.advice.hint color.blame.highlightrecent color.blame.repeatedlines color.branch color.branch.* color.decorate.* color.diff color.diff.* color.grep
color.grep.* color.interactive color.interactive.* color.pager color.push color.push.error color.remote color.remote.* color.showbranch color.status
color.status.* color.transport color.transport.rejected color.ui column.branch column.clean column.status column.tag column.ui commit.cleanup
commit.gpgsign commit.status commit.template commit.verbose commitgraph.changedpaths commitgraph.changedpathsversion commitgraph.generationversion
commitgraph.maxnewfilters commitgraph.readchangedpaths committer.email committer.name completion.commands core.abbrev core.alternaterefscommand
core.alternaterefsprefixes core.askpass core.attributesfile core.autocrlf core.bare core.bigfilethreshold core.checkroundtripencoding core.checkstat
core.commentchar core.commentstring core.commitgraph core.compression core.configlocktimeout core.createobject core.deltabasecachelimit core.editor
core.eol core.excludesfile core.filemode core.filesreflocktimeout core.fsmonitor core.fsmonitorhookversion core.fsync core.fsyncmethod
core.fsyncobjectfiles core.gitproxy core.hidedotfiles core.hookspath core.ignorecase core.ignorestat core.lockfilepid core.logallrefupdates
core.loosecompression core.maxtreedepth core.multipackindex core.notesref core.packedgitlimit core.packedgitwindowsize core.packedrefstimeout
core.pager core.precomposeunicode core.prefersymlinkrefs core.preloadindex core.protecthfs core.protectntfs core.quotepath core.repositoryformatversion
core.safecrlf core.sharedrepository core.sparsecheckout core.sparsecheckoutcone core.splitindex core.sshcommand core.symlinks core.trustctime
core.unsetenvvars core.untrackedcache core.usenanosec core.usereplacerefs core.warnambiguousrefs core.whitespace core.worktree credential.*.*
credential.helper credential.interactive credential.protectprotocol credential.sanitizeprompt credential.usehttppath credential.username
credentialcache.ignoresighup credentialstore.locktimeout credentialstore.locktimeoutms diff.*.binary diff.*.cachetextconv diff.*.command
diff.*.textconv diff.*.trustexitcode diff.*.wordregex diff.*.xfuncname diff.algorithm diff.autorefreshindex diff.colormoved diff.colormovedws
diff.context diff.dirstat diff.dstprefix diff.external diff.guitool diff.ignoresubmodules diff.indentheuristic diff.interhunkcontext
diff.mnemonicprefix diff.noprefix diff.orderfile diff.relative diff.renamelimit diff.renames diff.srcprefix diff.statgraphwidth diff.statnamewidth
diff.submodule diff.suppressblankempty diff.tool diff.trustexitcode diff.wordregex diff.wserrorhighlight difftool.*.cmd difftool.*.path
difftool.guidefault difftool.prompt difftool.trustexitcode extensions.* fastimport.unpacklimit feature.* feature.experimental feature.manyfiles
fetch.all fetch.bundlecreationtoken fetch.bundleuri fetch.followremotehead fetch.fsck.* fetch.fsck.skiplist fetch.fsckobjects
fetch.negotiationalgorithm fetch.output fetch.parallel fetch.prune fetch.prunetags fetch.recursesubmodules fetch.showforcedupdates fetch.unpacklimit
fetch.writecommitgraph filter.*.clean filter.*.process filter.*.required filter.*.smudge format.attach format.cc format.commitlistformat
format.coverfromdescription format.coverletter format.encodeemailheaders format.filenamemaxlength format.forceinbodyfrom format.from format.headers
format.mboxrd format.noprefix format.notes format.numbered format.outputdirectory format.pretty format.signature format.signaturefile format.signoff
format.subjectprefix format.suffix format.thread format.to format.useautobase fsck.* fsck.skiplist fsmonitor.allowremote fsmonitor.socketdir
gc.*.reflogexpire gc.*.reflogexpireunreachable gc.aggressivedepth gc.aggressivewindow gc.auto gc.autodetach gc.autopacklimit gc.bigpackthreshold
gc.cruftpacks gc.logexpiry gc.maxcruftsize gc.packrefs gc.pruneexpire gc.recentobjectshook gc.reflogexpire gc.reflogexpireunreachable gc.repackfilter
gc.repackfilterto gc.rerereresolved gc.rerereunresolved gc.worktreepruneexpire gc.writecommitgraph gitcvs.allbinary gitcvs.commitmsgannotation
gitcvs.dbdriver gitcvs.dbname gitcvs.dbpass gitcvs.dbtablenameprefix gitcvs.dbuser gitcvs.enabled gitcvs.logfile gitcvs.usecrlfattr gitweb.avatar
gitweb.blame gitweb.category gitweb.description gitweb.grep gitweb.highlight gitweb.owner gitweb.patches gitweb.pickaxe gitweb.remote_heads
gitweb.showsizes gitweb.snapshot gitweb.url gpg.*.program gpg.format gpg.mintrustlevel gpg.program gpg.ssh.allowedsignersfile gpg.ssh.defaultkeycommand
gpg.ssh.revocationfile grep.column grep.extendedregexp grep.fallbacktonoindex grep.fullname grep.linenumber grep.patterntype grep.threads
gui.blamehistoryctx gui.commitmsgwidth gui.copyblamethreshold gui.diffcontext gui.displayuntracked gui.encoding gui.fastcopyblame gui.gcwarning
gui.matchtrackingbranch gui.newbranchtemplate gui.pruneduringfetch gui.spellingdictionary gui.trustmtime guitool.*.argprompt guitool.*.cmd
guitool.*.confirm guitool.*.needsfile guitool.*.noconsole guitool.*.norescan guitool.*.prompt guitool.*.revprompt guitool.*.revunmerged guitool.*.title
help.autocorrect help.browser help.format help.htmlpath hook.*.command hook.*.enabled hook.*.event hook.*.jobs hook.*.parallel hook.jobs http.*.*
http.cookiefile http.curloptresolve http.delegation http.emptyauth http.extraheader http.followredirects http.keepalivecount http.keepaliveidle
http.keepaliveinterval http.lowspeedlimit http.lowspeedtime http.maxrequests http.maxretries http.maxretrytime http.minsessions http.noepsv
http.pinnedpubkey http.postbuffer http.proactiveauth http.proxy http.proxyauthmethod http.proxysslcainfo http.proxysslcert
http.proxysslcertpasswordprotected http.proxysslkey http.retryafter http.retrystatuscodes http.savecookies http.schannelcheckrevoke
http.schannelusesslcainfo http.sslbackend http.sslcainfo http.sslcapath http.sslcert http.sslcertpasswordprotected http.sslcerttype http.sslcipherlist
http.sslkey http.sslkeytype http.ssltry http.sslverify http.sslversion http.useragent http.version i18n.commitencoding i18n.logoutputencoding
imap.authmethod imap.folder imap.host imap.pass imap.port imap.preformattedhtml imap.sslverify imap.tunnel imap.user include.path includeif.*.path
index.maxpathlen index.recordendofindexentries index.recordoffsettable index.skiphash index.sparse index.threads index.version init.defaultbranch
init.defaultobjectformat init.defaultobjectstorageformat init.defaultrefformat init.defaultrefstorageformat init.defaultsubmodulepathconfig
init.templatedir instaweb.browser instaweb.httpd instaweb.local instaweb.modulepath instaweb.port interactive.difffilter interactive.singlekey
log.abbrevcommit log.date log.decorate log.diffmerges log.excludedecoration log.follow log.graphcolors log.graphindent log.initialdecorationset
log.mailmap log.showroot log.showsignature lsrefs.unborn mailinfo.scissors mailmap.blob mailmap.file maintenance.*.enabled maintenance.*.schedule
maintenance.auto maintenance.autodetach maintenance.commit-graph.auto maintenance.geometric-repack.auto maintenance.geometric-repack.splitfactor
maintenance.incremental-repack.auto maintenance.loose-objects.auto maintenance.loose-objects.batchsize maintenance.reflog-expire.auto
maintenance.rerere-gc.auto maintenance.strategy maintenance.worktree-prune.auto man.*.cmd man.*.path man.viewer merge.*.driver merge.*.name
merge.*.recursive merge.autostash merge.branchdesc merge.conflictstyle merge.defaulttoupstream merge.directoryrenames merge.ff merge.guitool merge.log
merge.renamelimit merge.renames merge.renormalize merge.stat merge.suppressdest merge.tool merge.verbosity merge.verifysignatures mergetool.*.cmd
mergetool.*.hideresolved mergetool.*.layout mergetool.*.path mergetool.*.trustexitcode mergetool.guidefault mergetool.hideresolved mergetool.keepbackup
mergetool.keeptemporaries mergetool.meld.hasoutput mergetool.meld.useautomerge mergetool.prompt mergetool.writetotemp notes.*.mergestrategy
notes.displayref notes.mergestrategy notes.rewrite.* notes.rewritemode notes.rewriteref pack.allowpackreuse pack.compression pack.deltacachelimit
pack.deltacachesize pack.depth pack.indexversion pack.island pack.islandcore pack.packsizelimit pack.preferbitmaptips pack.readreverseindex
pack.threads pack.usebitmapboundarytraversal pack.usebitmaps pack.usepathwalk pack.usesparse pack.window pack.windowmemory pack.writebitmaphashcache
pack.writebitmaplookuptable pack.writebitmaps pack.writereverseindex pager.* pretty.* promisor.acceptfromserver promisor.acceptfromserverurl
promisor.advertise promisor.checkfields promisor.quiet promisor.sendfields promisor.storefields protocol.*.allow protocol.allow protocol.version
pull.autostash pull.ff pull.octopus pull.rebase pull.twohead push.autosetupremote push.default push.followtags push.gpgsign push.negotiate
push.pushoption push.recursesubmodules push.usebitmaps push.useforceifincludes rebase.abbreviatecommands rebase.autosquash rebase.autostash
rebase.backend rebase.forkpoint rebase.instructionformat rebase.maxlabellength rebase.missingcommitscheck rebase.rebasemerges
rebase.reschedulefailedexec rebase.stat rebase.updaterefs receive.advertiseatomic receive.advertisepushoptions receive.autogc receive.certnonceseed
receive.certnonceslop receive.denycurrentbranch receive.denydeletecurrent receive.denydeletes receive.denynonfastforwards receive.fsck.*
receive.fsck.skiplist receive.fsckobjects receive.hiderefs receive.keepalive receive.maxinputsize receive.procreceiverefs receive.shallowupdate
receive.unpacklimit receive.updateserverinfo reftable.blocksize reftable.geometricfactor reftable.indexobjects reftable.locktimeout
reftable.restartinterval remote.*.advertisedas remote.*.fetch remote.*.followremotehead remote.*.mirror remote.*.negotiationinclude
remote.*.negotiationrestrict remote.*.partialclonefilter remote.*.promisor remote.*.proxy remote.*.proxyauthmethod remote.*.prune remote.*.prunetags
remote.*.push remote.*.pushurl remote.*.receivepack remote.*.serveroption remote.*.skipdefaultupdate remote.*.skipfetchall remote.*.tagopt
remote.*.uploadpack remote.*.url remote.*.vcs remote.pushdefault remotes.* repack.cruftdepth repack.cruftthreads repack.cruftwindow
repack.cruftwindowmemory repack.midxmustcontaincruft repack.midxnewlayerthreshold repack.midxsplitfactor repack.packkeptobjects repack.updateserverinfo
repack.usedeltabaseoffset repack.usedeltaislands repack.writebitmaps replay.refaction rerere.autoupdate rerere.enabled rerere.locktimeout
revert.reference safe.barerepository safe.directory sendemail.*.* sendemail.aliasesfile sendemail.aliasfiletype sendemail.annotate sendemail.bcc
sendemail.cc sendemail.cccmd sendemail.chainreplyto sendemail.confirm sendemail.envelopesender sendemail.forbidsendmailvariables sendemail.from
sendemail.headercmd sendemail.identity sendemail.imapsentfolder sendemail.mailmap sendemail.mailmap.blob sendemail.mailmap.file sendemail.multiedit
sendemail.outlookidfix sendemail.signedoffbycc sendemail.signedoffcc sendemail.smtpbatchsize sendemail.smtpdomain sendemail.smtpencryption
sendemail.smtppass sendemail.smtprelogindelay sendemail.smtpserver sendemail.smtpserveroption sendemail.smtpserverport sendemail.smtpsslcertpath
sendemail.smtpsslclientcert sendemail.smtpsslclientkey sendemail.smtpuser sendemail.suppresscc sendemail.suppressfrom sendemail.thread sendemail.to
sendemail.tocmd sendemail.transferencoding sendemail.useimaponly sendemail.validate sendemail.xmailer sequence.editor showbranch.default sideband.*.*
sideband.allowcontrolcharacters sparse.expectfilesoutsideofpatterns splitindex.maxpercentchange splitindex.sharedindexexpire ssh.variant stash.index
stash.showincludeuntracked stash.showpatch stash.showstat status.aheadbehind status.branch status.comparebranches status.displaycommentprefix
status.relativepaths status.renamelimit status.renames status.short status.showstash status.showuntrackedfiles status.submodulesummary
submodule.*.active submodule.*.branch submodule.*.fetchrecursesubmodules submodule.*.gitdir submodule.*.ignore submodule.*.update submodule.*.url
submodule.active submodule.alternateerrorstrategy submodule.alternatelocation submodule.fetchjobs submodule.propagatebranches submodule.recurse
tag.forcesignannotated tag.gpgsign tag.sort tar.umask trace2.configparams trace2.destinationdebug trace2.envvars trace2.eventbrief trace2.eventnesting
trace2.eventtarget trace2.maxfiles trace2.normalbrief trace2.normaltarget trace2.perfbrief trace2.perftarget trailer.*.cmd trailer.*.command
trailer.*.ifexists trailer.*.ifmissing trailer.*.key trailer.*.where trailer.ifexists trailer.ifmissing trailer.separators trailer.where
transfer.advertiseobjectinfo transfer.advertisesid transfer.bundleuri transfer.connectivitycheck transfer.credentialsinurl transfer.fsckobjects
transfer.hiderefs transfer.unpacklimit uploadarchive.allowunreachable uploadpack.allowanysha1inwant uploadpack.allowfilter
uploadpack.allowreachablesha1inwant uploadpack.allowrefinwant uploadpack.allowtipsha1inwant uploadpack.hiderefs uploadpack.keepalive
uploadpack.lazyfetchtrusted uploadpack.packobjectshook uploadpackfilter.*.allow uploadpackfilter.allow uploadpackfilter.tree.maxdepth url.*.insteadof
url.*.pushinsteadof user.email user.name user.signingkey user.useconfigonly versionsort.prereleasesuffix versionsort.suffix web.browser
worktree.guessremote worktree.userelativepaths
`.trim().split(/\s+/);
