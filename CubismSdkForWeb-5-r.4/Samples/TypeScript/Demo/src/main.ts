/**
 * Copyright(c) Live2D Inc. All rights reserved.
 *
 * Use of this source code is governed by the Live2D Open Software license
 * that can be found at https://www.live2d.com/eula/live2d-open-software-license-agreement_en.html.
 */

import { LAppDelegate } from './lappdelegate';
import * as LAppDefine from './lappdefine';

/**
 * 天气功能：获取并显示天气
 */
function createWeatherWidget(): void {
  let widget = document.getElementById('weather-widget');

  if (widget) {
    return;
  }

  widget = document.createElement('div');
  widget.id = 'weather-widget';
  widget.className = 'weather-card';
  widget.innerHTML = `
    <div class="weather-header">
      <div class="city"><i class="fa fa-map-marker-alt" aria-hidden="true"></i><span id="weather-city">Shanghai</span></div>
      <div class="update-time" id="weather-update-time">加载中</div>
    </div>
    <div class="weather-main">
      <div class="weather-icon" id="weather-icon">☀️</div>
      <div class="temperature" id="weather-temperature">--°C</div>
    </div>
    <div class="weather-desc">
      <span id="weather-description">正在加载天气...</span>
      <span>
        <i class="fa fa-tint"></i><span id="weather-humidity">--%</span>
        <i class="fa fa-wind"></i><span id="weather-wind">-- m/s</span>
      </span>
    </div>
  `;

  document.body.appendChild(widget);
}

async function loadWeather(): Promise<void> {
  createWeatherWidget();

  const tempEl = document.getElementById('weather-temperature');
  const descEl = document.getElementById('weather-description');
  const humidityEl = document.getElementById('weather-humidity');
  const windEl = document.getElementById('weather-wind');
  const updateTimeEl = document.getElementById('weather-update-time');
  const iconEl = document.getElementById('weather-icon');

  if (!tempEl || !descEl || !humidityEl || !windEl || !updateTimeEl || !iconEl) {
    console.log('Weather elements not found');
    return;
  }

  try {
    const city = 'Shanghai';
    const apiKey = '25378d75793f4fc09816430015ea85df';
    const url = `https://api.openweathermap.org/data/2.5/weather?q=${city},cn&appid=${apiKey}&lang=zh_cn&units=metric`;

    const response = await fetch(url);
    if (!response.ok) {
      throw new Error('天气数据获取失败: ' + response.status);
    }

    const data = await response.json();
    const temp = Math.round(data.main.temp);
    const description = data.weather[0].description;
    const humidity = data.main.humidity;
    const windSpeed = data.wind.speed;
    const weatherId = data.weather[0].id;

    tempEl.textContent = `${temp}°C`;
    descEl.textContent = description;
    humidityEl.textContent = `${humidity}%`;
    windEl.textContent = `${windSpeed} m/s`;
    updateTimeEl.textContent = `更新：${new Date().toLocaleTimeString()}`;
    const cityEl = document.getElementById('weather-city');
    if (cityEl) cityEl.textContent = city;

    // 简单图标映射
    if (weatherId >= 200 && weatherId < 300) {
      iconEl.textContent = '⛈️';
    } else if (weatherId >= 300 && weatherId < 600) {
      iconEl.textContent = '🌧️';
    } else if (weatherId >= 600 && weatherId < 700) {
      iconEl.textContent = '❄️';
    } else if (weatherId >= 700 && weatherId < 800) {
      iconEl.textContent = '🌫️';
    } else if (weatherId === 800) {
      iconEl.textContent = '☀️';
    } else {
      iconEl.textContent = '☁️';
    }
  } catch (error) {
    console.error('天气加载错误:', error);
    descEl.textContent = '天气加载失败';
    tempEl.textContent = '--°C';
    humidityEl.textContent = '--%';
    windEl.textContent = '-- m/s';
    updateTimeEl.textContent = '';
  }
}

/**
 * ブラウザロード後の処理
 */
window.addEventListener(
  'load',
  (): void => {
    console.log('Page loaded, pathname:', window.location.pathname);
    // Initialize WebGL and create the application instance
    if (!LAppDelegate.getInstance().initialize()) {
      return;
    }

    LAppDelegate.getInstance().run();

    // 每个页面都显示天气小部件
    console.log('Loading weather widget');
    loadWeather();
  },
  { passive: true }
);

/**
 * 終了時の処理
 */
window.addEventListener(
  'beforeunload',
  (): void => LAppDelegate.releaseInstance(),
  { passive: true }
);
