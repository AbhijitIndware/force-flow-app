package com.forceflow.security

import com.facebook.react.modules.network.CookieJarContainer
import okhttp3.Cookie
import okhttp3.CookieJar
import okhttp3.HttpUrl

/**
 * A12: the app never stores or sends cookies; every call carries its own
 * Authorization header.
 *
 * Plain CookieJar.NO_COOKIES is not enough: React Native's networking and
 * Fresco (image) modules cast the client's cookie jar to CookieJarContainer
 * and crash at start-up if it is anything else. This one is a container, but
 * ignores the cookie jar React Native plugs into it, so it holds nothing.
 */
class NoCookieJarContainer : CookieJarContainer {
  override fun setCookieJar(cookieJar: CookieJar) {}

  override fun removeCookieJar() {}

  override fun saveFromResponse(url: HttpUrl, cookies: List<Cookie>) {}

  override fun loadForRequest(url: HttpUrl): List<Cookie> = emptyList()
}
