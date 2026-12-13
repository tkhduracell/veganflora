import { BootstrapVue, IconsPlugin } from "bootstrap-vue"
import Vue from "vue"

import router from "./router"

import App from "./App.vue"

import "bootstrap/dist/css/bootstrap.css"
import "bootstrap-vue/dist/bootstrap-vue.css"
import VueFirebase from "./firebase-plugin"

Vue.use(VueFirebase)
Vue.use(BootstrapVue)
Vue.use(IconsPlugin)

Vue.config.productionTip = false

new Vue({
	router,
	render: (h) => h(App),
}).$mount("#app")

if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
	window.addEventListener("load", () => {
		const version = encodeURIComponent(process.env.VUE_APP_GIT_VERSION ?? "dev")
		navigator.serviceWorker
			.register(`/service-worker.js?v=${version}`)
			.catch((err) => console.warn("Service worker registration failed", err))
	})
}
