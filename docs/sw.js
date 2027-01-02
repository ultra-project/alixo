/* ============================================================
   Alixo — service worker de la version téléphone (portée : mobile.html)
   Fichier écrit à la publication par scripts/make-pwa.js à partir de scripts/sw-template.js : ne pas modifier à la main.
   - CORE : tout ce que charge mobile.html, vérifié (SHA-256) et mis en cache à l'installation. Un seul écart fait échouer
     l'installation : la version précédente reste entière, jamais un mélange de deux versions ;
   - LAZY : bibliothèques et données lourdes, mises en cache au premier usage, après la même vérification ;
   - tout le reste (Firestore, Google, releases.json, autres pages) n'est jamais intercepté.
   Une nouvelle version attend le geste « Mettre à jour » (js/pwa.js) ou la fermeture complète d'Alixo.
   ============================================================ */
'use strict';
const VERSION = 'ce01e6af7f9b2036';
const CORE = {
 "accueil.css": "10f34a787787bc8f2f9721fb8158dfa782d40d47221811f932de0468f1325238",
 "aiquiz.css": "82940e5c2219b550be88ba74fffc12eec8e0039675efd059d9dc476ce45ab87e",
 "alx.css": "1871503b68be8d08b14d1a11212d0ae001e13b76ba23637da09e7af5830085a8",
 "artefacts.css": "672b8cb549398ea2128fb6512f5fbd384cf2ea6d0d74371efb60b1c62aeabb11",
 "coco.css": "536072d8e51239fd7278215f3124e80efb61c6c8d2dc0d53663029ae83516139",
 "cococreate.css": "b38f7e8ab912cc74334927d3d2e8b4d8b45ce5838670b0127ef96931749fb931",
 "connexion.css": "02532f6a2b72466a1c78d0c68dfca5bfc7f8dca58d84116a44d9efd5c34a96a0",
 "docedit.css": "6ace9475ed858f2f8841a33ecf3356c1530a16d2a278ecc6861e4f4fae4d2ab3",
 "explorer.css": "91360768c8bf0b47529a69c43b0a0fccdefbfdc8e1ce7e00307afcda6d3beb1b",
 "firebase-config.js": "4dec0b9c4f3a6eca10e7fa16300b140367f1508bb28d7f3716341651172ade1f",
 "flow.css": "7fa998ffddb63d80dd1ac8db87c525f391c37e1380ac19fec217f673ef5aab2a",
 "folderedit.css": "c6e165ec46cbb12dbe259c3da58697aa5c2120f563f69e3c42f99058c3030a86",
 "fonts/geist-latin.woff2": "19f9c92546aa300c312235e3125af1b81394d8db9a4bc4a425cd5b641d2d54e1",
 "icons/icon-192.png": "ea737ed75272fd3a9e6cd70b2a93580aa24a69006093f8e231322a562fd0de53",
 "icons/logo-96.png": "c4f22d1b4328ef75c28abfbeb58437307b5b058979b536499869c6b22a9a46e7",
 "imagepick.css": "f846e71f8be2aa1947ae5a20c92c66697e349b07c69e622ccad18af87a49d1de",
 "img/coco-reprendre.webp": "9c89966713597bb6f11de1594f0af838dd155cc267a5abd6c4fbb26b6190b3f5",
 "img/fileicons/docs.png": "0e2bb31d12196405982dd21909e0d2ea0e3e72df4608fb6f4b6d7163e0484b49",
 "img/fileicons/folder.png": "5d0e66f9754e933c05f3a75bd51562df3ca12e50597fa475bcc70a520f04953f",
 "img/fileicons/planche.png": "d1c6502a987d8139aa128f2dac38d87706209141efebb1cc80ee7ad7c42a9a6d",
 "img/fileicons/quiz.png": "c8f9ee4341474e0fe7fbb10edfb15a91ff647f5ab9449157cb9bbd1a924f2943",
 "img/fileicons/sheet.png": "eaab1344ae9438c5cda8658ccfda382a72c07f7246b829bb2273b8727f5e48ed",
 "img/fileicons/slide.png": "b33fe03909ab9eb5d72d85c7c2a849f361efaca17c3d44f63403616a540bac7a",
 "imgtools.css": "bf8fced3258ea4ab949d43262cd37bae3b2772e57d5bdebc273f157036d51924",
 "js/accueil.js": "00570edaef754fbd6b5073cc2b93a5b0012dcca834046d3c7b1b203d67a7ce67",
 "js/aicloud.js": "80bc8dbfdefcaad11e74a035318430044c61dd45df0147780b82e9b35a9ff9f2",
 "js/aiengine.js": "55509876dc6a3b4ee42cb8f39691e4802b640fad95bc693ebc2f36904ce8f9ac",
 "js/aiquiz.js": "771d1fd7a93d31814f75489ef626d8d49b21c3c53466842744c4b578944f72b0",
 "js/alixoai.js": "197bfd2e87ca280e8410a6acadc0598cbb673991a45ecb9e8ebfc5e2f3de561b",
 "js/alx.js": "e87e0f823a970b198ca3a284573faef8feec606642063cb7ffba2bb104fefaba",
 "js/app.js": "a5ebb45fbb40f3fe890325b4066d8d3337f09e8c2c1b165220f878cbdc1c2a46",
 "js/artefacts.js": "b659f2f275f0546605641e8d8d7c0238238989358f8e4d3f7b3a70bfb61f8bb9",
 "js/auth.js": "9c30671b06ef049e3f5bac1daf473485693faac91132e2b69e9838126d1890ef",
 "js/bizchat.js": "aae0a9fdf2d858122e36e678c5f2ee958335803737947ce4cf085a3243eba866",
 "js/blockpicker.js": "f1249398a3caefff27da673c2cd0c214183bc483f33523baf812b56f8635412a",
 "js/board.js": "07db31ef19fbe0458aab1c8d5cd8f78857749ab445723dd829dec0797551d73d",
 "js/business.js": "644a36a228686869a037c944ed4e0fedd08f9504bf8b7351c156d86b321b519a",
 "js/cadre.js": "4d7204908479c791177c24ddbdfbc77d70a2bf03766dcf2a47b7eb7cd9178f3d",
 "js/charts.js": "57f9be918d174f8e7c1fdb948c05f3fcab14150aeeb4c454ffcf8fbd3bc19f31",
 "js/cloudconfig.js": "4f2bc1ecc77ac77d63d905145e9ece347dd498fd1a37de6e37354379f89bbb46",
 "js/coco.js": "ca70fa0ef3148553d968d3540b5cd40e4ee8ab67a93066f3535e0f67ad2e82ac",
 "js/cococreate.js": "0592c38b635448560cc69fbc0fc6930288d9964d33e10e0bb9a87184edc5d4c6",
 "js/cocotools.js": "549e300a31b2fc96b6681d3e411b23d239105993d1512577a60fd2adfd43a6e0",
 "js/cocursors.js": "d91586dcbfda71695585b4426f7d705e946d0cbf83b2eed5697da093b682ecdb",
 "js/coedit.js": "1065e4c4721edb13461d70671b166f5bc0541e5f69ec71a20f3a0dc31d4334d3",
 "js/complete.js": "05a84650749c8d0fe45659073f1217d471d8be75c062cec09d59bb9cdc3cbe05",
 "js/connexion.js": "5e29784333e6e7592463201621b195331719f56d7745be67faf359766414ac41",
 "js/corr.js": "ee0ab1f9ad557f807cf360a4bf426b094fb48e8f3aac2bbda42719e643a2c233",
 "js/ctxhold.js": "21ae6baaf5e94f6cc6520d2eab524f08074098cc9f25718d99934206ec50eb31",
 "js/dico.js": "409340d9b9b04fda4d0fde20065434100cdec4c6e6b116b99510835080541679",
 "js/docedit.js": "43834345eddd0c6b09e3bba4f63268bc9376650827dff59190d060fe348bd172",
 "js/docx.js": "8a7e140fa387c48cb0594fcab48d6d7b5689dee7580ec629f0ab2d2f3b608874",
 "js/draw.js": "fae5ee16be4ab457b138163babe2ebeb1e05f57c046278b6dacc5b8b0a62a95c",
 "js/editions.js": "3f5770e15b4f7b9f6015673c96c5143cc9a01d1ad6f222769f5a551dbaba0c8b",
 "js/explorer.js": "8d681428835eaef16ee6007c7d6b3765f864d7e15960cf53bfb7ac88353d65f7",
 "js/export.js": "07ffa4e5bab63b4dcbba7720b6bb30cfc9f51149ea3cf5f1b10f02ce0a8c4aa8",
 "js/fiche.js": "ed0f0dc11bf505feaf987204f1f3ff4dbaf0528305a4955c3cf4062b1b80288d",
 "js/files.js": "60745cd2c6398b450d58096a231669a1076040f9562880fa3c4618e4bf03ee83",
 "js/folderedit.js": "5373146a004941527e2d8a538c7d930665bf41393c2b66d4118478f21c33db06",
 "js/grammaire.js": "73a85397840cc6ff01fe44024ffa32a872122c00f13baee8a834999db95f54dc",
 "js/graphs.js": "5b015ee05af814b4bcc7bc64c5ff00f97b086ff47d88a93ab9c6ca1bd95af473",
 "js/ical.js": "9a5f4b94519aaa133141ec00cc2c1dda28b3e7cdc08680e217cfb267f98c3fc4",
 "js/icons.js": "4b936fab26bd1dd3fac8ecedd935061ac05f41407f7dc1ec1b4d36b37dad5297",
 "js/imagepick.js": "ae227eb428edde88d5d097fea10c08c62ec96deb04854d8493c9fd689dd30e39",
 "js/imgtools.js": "47841e247e836fe076c5099ebb6ce41be20a4ddc660a9ea9622336033be5c702",
 "js/inlineicon.js": "90c03ff783be924c25be2924a43b1240239aad99de00b84a34c3d308edf6e434",
 "js/lazy.js": "d495e6a8719621c468e9d8a1af1eaafbcccafa5c5424ecd756df76149663a951",
 "js/math.js": "db1c396d527329d204c2c2c30ccc4582a0f7033783d703e155080f1ca8bbe9b4",
 "js/mdpchamp.js": "18b0a92b91875decd33895f8af27cc534710e6db480a8ae16cbdb3e9b20d7245",
 "js/med.js": "6e5377108048b801cd81424e55d98452e7c8f6122fc2c6af29f683d8f42dfd60",
 "js/mobile-espaces.js": "a9e7ec3304badf7e54a695d2179bd2b728a6585df0051c487cae7856bef28b10",
 "js/mobile-home.js": "040cd549d16c814a5442386123f4fb32eb076e6fed6f21ab90a229ca138ab51c",
 "js/mobile-nav.js": "030e8271290d745954c3226fcb7e287faf79f9560ff1fd1bbc89641a0ef6d01a",
 "js/mobile-read.js": "2a58f8806e2d1645b16c942d87e08c3cc2c547b0976ee7d552d2408d48cbb59d",
 "js/mobile-reglages.js": "418ad916d53034ade17599ba9b3c5e3b42f0f17fc0502324e216360dd492cb01",
 "js/mobile-revise.js": "60278ff324ea2c302bf5c8bb4a3fdbad1a65251c7601ea6c491f745d22130fef",
 "js/mobile.js": "91b1d2a5805f33d17f928a33684c6eed16d886ca92fc134c1fb6827d3384e11c",
 "js/motdepasse.js": "7023b961ddb4e4022d6e9ff32dff0a6458e05c56abf574588d3c864c41dfea52",
 "js/nest.js": "892dca40a0da66946ff233bd785591761240151fb9bcc91c9537f18daf3d4495",
 "js/notify.js": "7f66935f1c034f8a1d6f6babfd798cd23c9355623c0172cea3cd462bc126a509",
 "js/odt.js": "2500d61bd19e6481af4c8e1020dc7c306f8f8a732a4447610a78a8c7bdc36212",
 "js/pagetabs.js": "5f303c2327d7da22d393ffb72cf162e802b8d9efafe4c474a0b0255bd19aa1ac",
 "js/pdf-ai.js": "2e46554802351742be5d387c1c34021a74f3bd6fbaa60f8b7eb640359a0a6394",
 "js/pdf-annot.js": "38ef6c971575a3edfd0aee059c3697ca8a3d9f926a1edd6fd7be495a41b095fb",
 "js/pdf-write.js": "57c5220468c51b9ceed71ac06f4a0b6489a68ff24477cc1e8cd087219bbdd6a2",
 "js/pdfview.js": "5e20aefa76399958c46dabaac07379e26d00d24bc70569bd3cda8f550fac8d22",
 "js/photodrop.js": "2a23e4d93edaf26073aa9865b5a859402dcba08cb81013f90b165e67a8b2939a",
 "js/pwa.js": "e490718008eea36b32d3d9623ffbdcdf3555f84fc8b9f65cb847093f91efde9e",
 "js/quiz.js": "2fe522259fa0563af5a11ce8f3973a43332a1c9b0e6838c09c3d6e557a63a3ae",
 "js/quizcore.js": "f5c3c2ee4b57d9dcb387181f2f273a14812d24dd70eadc0bac9a0edf0499ceab",
 "js/quizfx.js": "666221bb9b346c1d3823c196ad2191391e5fb38c385c5da6ca2c4d33eb39fb13",
 "js/sanitize.js": "f79e08080aa9d5e6f0550adf4cb4ab6740dd6871d506dcc1e6e0d694a8499407",
 "js/scan.js": "a2c8d623c7c3e87084d347f42d6ca1b24fdf9cd28e1758173f17c217002b0d47",
 "js/share.js": "48126958fd2abc90f230d818bc754623dc195e869bf89b32820128d0af57f1a5",
 "js/shareview.js": "d3a6ae8c7f9548caf2807eab780ce42c0e05a50a7f40f81d1adeafba0c160853",
 "js/sheets.js": "41909cd56b30020ba5c49a98b7e8a2f2886e828b9f6064ea7bd4819b16a8f63f",
 "js/slides-bank.js": "ed2c57baaddb8b9bbe07ee5e05912014f61cf5210e36527b342eb68fecb701dc",
 "js/slides-fx.js": "10ac3df2bf249bc3b3c9ddbc1cef6ec1148817bec9c689dfbce47c1f862ed2fb",
 "js/slides-media.js": "9b4e21b2bd67c03252240ca5a4db112037665cab2f177cbd4810df9c20147c69",
 "js/slides-present.js": "94c922b3fc953b73131bb670806fa5cd55d90917c10763f6bc5d0d4788f0441c",
 "js/slides.js": "3ecf4203f8d7b702316c7c1f30235db641633c4b001508b4cad4980cdc7d8096",
 "js/specblocks.js": "f478010acfd8a7db514c1a039f8f492b3b7e9815731e59ffe776292aa631226d",
 "js/split.js": "c4ff5034b55e7c0589d53144ebcfc2699dc6128059f29a495e27a3aff4d26d0c",
 "js/stats.js": "bb1b3237e4ceaa7013b3e77c38b40cd6be336c77ec142e6920c848afd02a0498",
 "js/sync.js": "c078bd4eb283f6821471a0ba97dd48f56c161520084366a347a1e6b22919c016",
 "js/textstyles.js": "ffe404d031da95a453c0ccaee716b63abc9ef5a3e23d6ea965f6686bc5664305",
 "js/timeline.js": "13e2424ee0967a61d1cab942dac3235b55d29f856698243028807e39f00ed882",
 "js/todo.js": "e45c613ae6922535b8b2233bdcbf4d298260d35d726b206c6dfc390b4d6eec10",
 "js/toolbarprefs.js": "3986c8d8bdc77fc1e161de12dab4798ea0951a0134c1a961cb43285854373dd0",
 "js/vendor/firebase-app-compat.js": "2ac3f051aa8c357f050c18b6a8d57867f59ed85b61949acf21142139581f5cc4",
 "js/vendor/firebase-auth-compat.js": "444be4c9e8bb4d16d2778177bb35fcad0f7b5b3927a81e6095a4978bad324572",
 "js/vendor/firebase-firestore-compat.js": "a0f75faf230ae93e1618625b89d32497fed320eae790227c06aace4fc127d9ae",
 "js/vendor/jszip.min.js": "acc7e41455a80765b5fd9c7ee1b8078a6d160bbbca455aeae854de65c947d59e",
 "js/vendor/qrcode.js": "79ec86f82856005b1c887905cfccfcfbec3821ca61c7fd5a952faa5f778f791c",
 "js/wallpaper.js": "d8a7546fef6a93550b1516917a5daf661e800c2d6121d1dbeec31d421236433e",
 "js/whatsnew-scenes.js": "500a72d15f6f93270e98af013b5b3e04be7ab005801d9d745667db12364ea294",
 "js/whatsnew.js": "ded92bcd469f21e96435ff8e11d20c99ea73206dd6108abfb02bf540ee0601ee",
 "js/workspace.js": "54a78849a3e874112bbe0fcbd51834ef661505910a84a14e0bf0b910dc599594",
 "js/xlsx.js": "1e65e52a9f8a8483eaf122fe698de7806e7661881a7cb60b35924f9dfe643d1d",
 "js/zoom.js": "82acac98bbc0245d8563256762a2f5985152cba6c8ee68c90b26bc844d6cda7d",
 "libtools.css": "06055baaed3c73fe472bc2fe66290ac1c8877e279f0ab21404b6289e0bd66707",
 "manifest.webmanifest": "0685dcf320f8474d6aaa4a913656b87c65aff78584cb545775c7551f0d60db82",
 "mobile-accueil.css": "f8a773d1778ba396ad43ab35c5672773dc846802cb177f8b961d32a081c711ea",
 "mobile-ecrans.css": "b147fb4d6a0d657508bf7aeb27294104804d537066dd458afe63c1d4a9813699",
 "mobile-espaces.css": "05d7090b7fe99ff2f797bf2206fe7754b2cffc0cf5628150f16a434bd16bec86",
 "mobile-reglages.css": "b91f3e99ba2c03b430058bcd3204f49cf5c06526b5ba4782e7b9a0abfbb55f32",
 "mobile-theme.css": "e8c97a50dd6794cfebab87cdc8572106e9fe2b68deece149e75ea699c1905a7d",
 "mobile.css": "5e4b0bc7c33cf18ac4eeb3a90b1df78cb3f2fd2bd322d578fd377c5e3dbbd231",
 "mobile.html": "68065391c936fcbe45545cdb45182a42392f3299182768996dc7c802edf8a2f7",
 "modals.css": "784ecda9ea995abb6e671f59b017f1cc43e8c74c71fb189282576b11ba1733e0",
 "motdepasse.css": "6bef4e1828e66a1d7f053051f9ff50082bff0b46884d2209f656f5504e1f92b9",
 "pagetabs.css": "e26dba391ae220eca1676f116460e4c59eb9aca5d725555e018e379300c44fd3",
 "pdfview.css": "9bab1214ae3ee1d6dd1caf56feddcf5de2f3ea224a4601d60ba6bea943109dd7",
 "pwa.css": "8df691e3dfa3f1efd3cd5813578848fbe2b4bb3aefb33629bb8d29b1189ff822",
 "quiz.css": "329c9fedc2651f04e87b867baf329ee75581888ff7afcdcee3fd099d88b7249a",
 "quizedit.css": "8a8cba4a4b69ecac15e87e60a797e1fb1465841ee784eb1a186252d1a3acf671",
 "shareview.css": "3503751085ecf8e738da2d561166b0d7b3117ae2436be91e2a1f61cfab5f2396",
 "slides.css": "8fb275466ec0a3abeec3f8c4d6665cc8f34986f6deb297dc86d62fc1f0f81894",
 "styles.css": "4cbd29f69ef559e95c8844637c47d18cd1db974c0570d100c397368a271a5d82",
 "timeline.css": "4747094eeb7e2aa5864d37c8b59941c69faa3e2d8939014b6c9d543dbebc3806",
 "todo.css": "7b7f7cdc606009bac2d2fe4c5f4475785f927615c8f077da0d455754e43845c0",
 "whatsnew.css": "a14d9738e919a3bd7c19a9eb7e59222f487409c14ad538ff0cffd047df779b01",
 "workspace.css": "c23b0e056d32c7670f7b23f4f1a53c73db0fae86b7fdd9f9baa7a1ec26630ba2"
};
const LAZY = {
 "aifiche.css": "42ea691e0dc829f98a8cfce479d733592675829f4ede9a753fe976ddceab7725",
 "dico/fr.txt": "6c9e2d1db1afa81300ff66bbb25f85aa7884c61a7e073d5b2ea730ba854279e7",
 "dico/la.txt": "ebfa6544ba860d71e491018114e8c0464668f8b1f9108aafbef6e582183ea80f",
 "fonts/geist-latin-ext.woff2": "824f485b5d26e2f2da3c2b236132ece1bc8e4e43373452950bb0e40548b4313f",
 "fonts/geist-mono-latin-ext.woff2": "1a189eb997c3e2ece68373e387afaec9e8617424186c4b1ab3cff7c54ba6223b",
 "fonts/geist-mono-latin.woff2": "684ad5b531f81d43c1e8c7038262d5db7cdc1f68006e04d6c7769efa8d33c8cc",
 "fonts/overpass-latin-ext.woff2": "2e48ce0aab9e74c93eda9218a8229addef1d219064328b1295b9316169b2a44d",
 "fonts/overpass-latin.woff2": "6dba3eef3ccc3cc54320a29504edf26d6cc2a20a4c00b748dc7a31ddf86fde9f",
 "google-g.png": "d1ce9c2af0b10a7333abc99bc706f9a6a199e5b65bf3e3009624f076b8638e6a",
 "guide.css": "fe09b0b494e7badf4ab8d3ed4f5e36f9f3aaaa23b85a8ccd90bc578353d51c9f",
 "iachat.css": "0a8bdafc7d12d2b4beea3bc4f8cd69164988accbdbfd8eb7e927984be80beaa1",
 "iamemoire.css": "951c8f6ff11aaff6bb97c81638115be4dbbeae18f2288cffbd8901c490ee5d85",
 "icons/apple-touch-180.png": "49566cdb38ac738896d8774bfeab25fa547f02aa9b45e14bce3aefc8b522d234",
 "img/coco-cle.webp": "c76ed16fb2b1bae9e9e3453fb76302b172e9f201b6b010f08ede39f830b89b31",
 "img/coco-lecture.webp": "6ee34e89792863487dfc54591e8a2e0cfe59c206b9702f93e0b7392494339ebe",
 "img/coco-oh.png": "81687036fbc9fc254d9ea36598a486aa3de00cdc9d16178ab8cef426c52e3f59",
 "img/coco-peche.webp": "a7b62b8b312ee16260df238c39ba8764e079c916464fbcd362cae68aa44cf9a2",
 "img/coco-plus.webp": "d5f176921b47e834414afd54946f2c3884388c54ea1b8705c9ef93dcc4aca928",
 "img/coco-quiz.webp": "3732dd5e0384c6733b5d6a3ba62a42b700aec4bebc2f2610d52fed9a22956958",
 "img/coco-salut.webp": "cde26c55c1324fcf0f2f7d0e316b95efdf7b8cc7caeec75de5b2e2de28e5b07e",
 "img/coco.png": "52f618fd12cd4282e3babc7f09f4e8a77a43eb81ba5dea27d6707fc7d76698ac",
 "js/agendas.js": "53263bd5ee47baaf875ee4c5bc20e941d7f991464303999a7c189543e21ae13f",
 "js/aifiche.js": "9700ef04ca3e33c21f7f5387e5e4e1068ae3eff16f9c56e2d58006e725bada1f",
 "js/galaxy.js": "6b13d69478ef4aa38c9014ea12b6d39c7336e4f24c35446d4eab7668145b2393",
 "js/guide.js": "aee6cb4e88f99ca357c1db7d91a269b1abd66e7a551dfd51635507cdcaa74ae1",
 "js/iachat.js": "d4e828563c84b47c5da472fcf90f2a80df741f44501788918b206db8f465f822",
 "js/iacours.js": "4b76abd1e3f0d432510ba6a14782379c1f894dfc9a3fd08c4ac832bea9648f39",
 "js/iamemoire.js": "b5e47d7168bba4a997cc6d03fb801937b57c8192441bcb726de9c94c65925dfc",
 "js/iaquiz.js": "1fd359ffa78476c2ce35fe01cae724aec85e1bdb4e96a0889dc559a9c2ab65bd",
 "js/lexique.js": "600513a4045502e4cbb462af776974ebf78758182da83c196f74806b394abe87",
 "js/pdfboot.mjs": "658a20fa17d6407c92cdf96271d41e96a482f97b60d42f77df4d6eaaf8ea153b",
 "js/pubs.js": "ab6c7eca5bf1228274931b3cace725c820034e58367b24a5247a9d0d4256a437",
 "js/quizprint.js": "4a74cbe751a8e37ec590f30cf7967e603474a88c67714a5aed2fa7603024978d",
 "js/vendor/mammoth.browser.min.js": "e660d427ddb9aaf51cf4ca237512d0776141a58f0dfb0fd58b576721e8195e2b",
 "js/vendor/pdf-fonts/FoxitDingbats.pfb": "845c752392b6c914fb989c75a08b7792b88f542d2499042ef2889f8c814a16ed",
 "js/vendor/pdf-fonts/FoxitFixed.pfb": "b6c8fe53f134b8b6d4578cd2d544df4cee9624c4efa8d51a560fb40ea296101b",
 "js/vendor/pdf-fonts/FoxitFixedBold.pfb": "f1b7159702973f54fc86254ea38bcf3712b2a736eb3a0995751e9f4bb45ad603",
 "js/vendor/pdf-fonts/FoxitFixedBoldItalic.pfb": "8a000945843bd31add06aee63bf9fd41b7578b4f3242a4b7cd46349ad9d24d4d",
 "js/vendor/pdf-fonts/FoxitFixedItalic.pfb": "5007faf8320fa1fcc08b8894b356ad976f60b992ba29ee5272578bbdebaf3876",
 "js/vendor/pdf-fonts/FoxitSerif.pfb": "4f57d2b9d884af8f907bf22df6019b52d86cbf6214fdbd02b1ae05472a543f35",
 "js/vendor/pdf-fonts/FoxitSerifBold.pfb": "0bdf4b04e964139818d51eda03d566ba999fc3ba2421b1c6c51f9dc969022e80",
 "js/vendor/pdf-fonts/FoxitSerifBoldItalic.pfb": "a406cac82583bf98175cb62c87ed5e95c45fbb34eece63a10b0a13e793cb2e10",
 "js/vendor/pdf-fonts/FoxitSerifItalic.pfb": "610ae0687198045c4db5d1a6650fd5e92536631706382eb8b72e38df578d0ae9",
 "js/vendor/pdf-fonts/FoxitSymbol.pfb": "47967d055530e7357088a08403115425643ec2cdfd6201ba8af0fbd7116c1539",
 "js/vendor/pdf-fonts/LiberationSans-Bold.ttf": "3973aa5054fb467dd5627245d3dc82e37bf16fe075756156a570455871351582",
 "js/vendor/pdf-fonts/LiberationSans-BoldItalic.ttf": "c80fa7f2ffa0e01d4d8dcd6a6d1e43eda665222d1b4db597dde1174c456006cf",
 "js/vendor/pdf-fonts/LiberationSans-Italic.ttf": "830c5fa600505fb4c1a271b4271c53c44bae43f492b2a240d0e98a3a7a380121",
 "js/vendor/pdf-fonts/LiberationSans-Regular.ttf": "4659bc0c58c5028dd488ec928d41d9265db43d9b669fc14ca8b0832daca7b144",
 "js/vendor/pdf-lib.min.js": "0f9a5cad07941f0826586c94e089d89b918c46e5c17cf2d5a3c6f666e3bc694f",
 "js/vendor/pdf-wasm/jbig2.wasm": "466f45c2a61a698152fb5400c27e56ff2ceb73dcb71fde3fc366a502308eaab0",
 "js/vendor/pdf-wasm/openjpeg.wasm": "7ea4b2b04613370ad4e9c1162da750cc88b4b176eac0d0c164b3caff23fc0a46",
 "js/vendor/pdf-wasm/qcms_bg.wasm": "663d86126d5f5fcb1c61490f94353e2a8375660b8c5498ab3ebab5a34b08800e",
 "js/vendor/pdf.min.mjs": "522ad2c83bc8a0010e7f0cc60d0892b77c8d2bf2c9702dc12288311d94270f42",
 "js/vendor/pdf.worker.min.mjs": "b4c8353ded0d88d2e2009574a29eb4e0c3ff7e942ecdf51ef5f71566a9667f31",
 "logo-business.png": "55ea352d5e78d849b47abaa49a714b1ccb682450d1ff492b9b31259ddf2ed19e",
 "logo-plus-mail.png": "3c2b074ab48acff84aeeee558b64874a1650e6ef60971e0695bcfb1f17eb15e8",
 "logo.png": "1b72d982aba9d2bc580445561ac87ffff165b05a37b0cef0f265f35adaaa79bc",
 "pubs.css": "fdf810a1fc2515b4b4db7dbd80561e7ba3c06e05f7e1dc71d9624af4b6b79ef8",
 "quizprint.css": "7a94a928f5d1123dd8169963ebc64ef3c92959916ca656297a384546f93cc61b"
};

const PREFIX = 'alixo-tel-';
const NAME = PREFIX + VERSION;
const BASE = new URL('./', self.location.href).href;
const PAGE = 'mobile.html';
const sums = new Map([...Object.entries(CORE), ...Object.entries(LAZY)]);

const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
const sum = async buf => hex(await crypto.subtle.digest('SHA-256', buf));
/* réponse neuve : ni redirection, ni en-tête d'encodage de la réponse d'origine (le corps est déjà décodé) */
const answer = (buf, from) => new Response(buf, { status: 200, headers: { 'Content-Type': from.headers.get('Content-Type') || 'application/octet-stream' } });

/* fichier de cette version : pris sur le réseau et vérifié ; exception si l'empreinte ne correspond pas */
async function download(rel) {
  const want = sums.get(rel), dated = BASE + rel + '?v=' + want.slice(0, 10);
  /* ?v= : l'adresse change avec le contenu, un cache intermédiaire (Cloudflare) ne peut pas rendre le fichier d'avant. Les images
     et les polices sont d'abord prises à l'adresse que la page vient d'utiliser : elles ne sont pas téléchargées deux fois. */
  for (const url of /\.(?:js|mjs|css)$/.test(rel) ? [dated] : [BASE + rel, dated]) {
    const r = await fetch(url, { cache: 'no-cache', credentials: 'same-origin' });
    if (!r.ok) throw Object.assign(new Error('HTTP ' + r.status + ' : ' + rel), { stale: r.status === 404 || r.status === 410 });
    const buf = await r.arrayBuffer();
    if (await sum(buf) === want) return answer(buf, r);
  }
  throw Object.assign(new Error('empreinte inattendue : ' + rel), { stale: true });
}
/* même fichier déjà gardé par une version précédente (ou par une installation interrompue) */
async function kept(rel, caches_) {
  for (const c of caches_) {
    const r = await c.match(BASE + rel);
    if (r && await sum(await r.clone().arrayBuffer()) === sums.get(rel)) return r;
  }
  return null;
}
const openAll = async () => Promise.all((await caches.keys()).filter(k => k.startsWith(PREFIX)).map(k => caches.open(k)));

async function install() {
  const old = await openAll();
  const cache = await caches.open(NAME);
  const todo = Object.keys(CORE);
  const worker = async () => {
    for (let rel; (rel = todo.shift());) await cache.put(BASE + rel, (await kept(rel, old)) || await download(rel));
  };
  await Promise.all(Array.from({ length: 6 }, worker));
  /* bibliothèques déjà utilisées et inchangées : encore disponibles hors connexion après la mise à jour */
  for (const rel of Object.keys(LAZY)) {
    try { const r = await kept(rel, old); if (r) await cache.put(BASE + rel, r); } catch { /* reprise au prochain usage */ }
  }
}
async function clean() {
  await Promise.all((await caches.keys()).filter(k => k.startsWith(PREFIX) && k !== NAME).map(k => caches.delete(k)));
}
/* le fichier publié n'est plus celui de cette version : la page cherche la nouvelle (js/pwa.js) */
async function tellStale(id) {
  try { const c = id && await self.clients.get(id); if (c) c.postMessage({ type: 'alixo-perime' }); } catch { /* page fermée */ }
}
async function serve(request, rel, client) {
  let cache = null;
  try { cache = await caches.open(NAME); const hit = await cache.match(BASE + rel); if (hit) return hit; } catch { /* stockage indisponible : réseau */ }
  let fresh;
  try { fresh = await download(rel); }
  catch (e) {
    /* fichier du démarrage effacé du cache par le navigateur : le réseau, comme sans service worker */
    if (rel in CORE) return fetch(request);
    console.warn('Alixo :', e);
    /* 409 : une autre version est en ligne (js/lazy.js propose la mise à jour) ; erreur réseau : pas de connexion */
    if (e.stale) { tellStale(client); return new Response('', { status: 409 }); }
    return Response.error();
  }
  if (cache) { try { await cache.put(BASE + rel, fresh.clone()); } catch { /* plus de place : servi sans être gardé */ } }
  return fresh;
}

self.addEventListener('install', e => e.waitUntil(install()));
self.addEventListener('activate', e => e.waitUntil(clean()));
self.addEventListener('message', e => { if (e.data && e.data.type === 'alixo-activer') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || r.headers.has('range')) return;
  const u = new URL(r.url);
  if (!(u.origin + u.pathname).startsWith(BASE)) return;
  const rel = (u.origin + u.pathname).slice(BASE.length);
  /* l'adresse de la page porte des paramètres (?doc=, ?join=…) lus par l'application : même fichier */
  if (r.mode === 'navigate') { if (rel === PAGE) e.respondWith(serve(r, PAGE)); return; }
  /* « ?v= » : posé par scripts/make-pwa.js ; une autre version que la nôtre vient du réseau */
  const v = /^\?v=([0-9a-f]{10})$/.exec(u.search);
  if (sums.has(rel) && (v ? sums.get(rel).startsWith(v[1]) : !u.search)) e.respondWith(serve(r, rel, e.clientId));
});
