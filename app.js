<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#0f5132">
<meta name="apple-mobile-web-app-capable" content="yes">
<title>عقارات جدة ومكة</title>
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css">
<link rel="stylesheet" href="style.css">
</head>
<body>
<header>
  <h1>عقارات للبيع · جدة ومكة</h1>
  <div id="meta"></div>
</header>

<div id="sampleBanner" hidden>⚠️ هذي بيانات تجريبية. أول ما يشتغل التحديث على GitHub بتظهر العروض الحقيقية.</div>

<form id="filters" autocomplete="off">
  <input id="q" type="search" placeholder="الحي… مثال: النزهة">
  <div class="row">
    <select id="city"><option value="">كل المدن</option><option>جدة</option><option>مكة</option></select>
    <select id="type"><option value="">كل الأنواع</option><option>شقة</option><option>فيلا</option><option>دور</option><option>أرض</option><option>عمارة</option></select>
    <select id="rooms"><option value="">الغرف</option><option value="1">1</option><option value="2">2</option><option value="3">3</option><option value="4">4</option><option value="5">5</option><option value="6">6+</option></select>
  </div>
  <div class="row">
    <input id="minP" type="number" inputmode="numeric" placeholder="أقل سعر">
    <input id="maxP" type="number" inputmode="numeric" placeholder="أعلى سعر">
    <select id="adv"><option value="">كل المعلنين</option><option value="مالك">مالك فقط</option><option value="مطور">مطور فقط</option><option value="وسيط">وسيط فقط</option><option value="!وسيط">بدون وسيط</option></select>
  </div>
  <div class="row">
    <select id="src"><option value="">كل المواقع</option></select>
    <select id="sort"><option value="new">الأحدث</option><option value="pa">السعر ↑</option><option value="pd">السعر ↓</option><option value="ppm">سعر المتر ↑</option></select>
    <label class="chk"><input id="drops" type="checkbox"> نزل سعره</label>
  </div>
</form>

<nav class="tabs"><button data-v="list" class="on">القائمة <span id="cnt"></span></button><button data-v="map">الخريطة</button><button data-v="dir">دليل التواصل</button></nav>

<main>
  <section id="list"></section>
  <section id="mapWrap" hidden><div id="map"></div></section>
  <section id="dir" hidden></section>
</main>

<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script src="app.js"></script>
</body>
</html>
