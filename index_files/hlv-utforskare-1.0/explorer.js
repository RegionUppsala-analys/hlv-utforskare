window.hlvExplorerBindViews = function (map, indicators, groups, data) {
  const mapButton = document.getElementById('hlv-app-map');
  const dashboardButton = document.getElementById('hlv-app-dashboard');
  const dashboard = document.getElementById('hlv-dashboard-view');
  const topicSelect = document.getElementById('hlv-dashboard-topic');
  const indicatorSelect = document.getElementById('hlv-dashboard-indicator');
  const categoryData = data || [];
  const groupById = new Map(groups.map(group => [group.id, group]));
  const indicatorById = new Map(indicators.map(item => [item.id, item]));
  const topics = [...new Set(indicators.map(item => item.category))]
    .sort((left, right) => left.localeCompare(right, 'sv'));
  const exportOverlay = document.getElementById(
    'hlv-dashboard-export-overlay'
  );
  const exportError = document.getElementById('hlv-dashboard-export-error');
  const infoOverlay = document.getElementById(
    'hlv-dashboard-info-overlay'
  );
  const guideOverlay = document.getElementById(
    'hlv-dashboard-guide-overlay'
  );

  function setMode(showDashboard) {
    dashboard.hidden = !showDashboard;
    mapButton.classList.toggle('active', !showDashboard);
    dashboardButton.classList.toggle('active', showDashboard);
    mapButton.setAttribute('aria-pressed', String(!showDashboard));
    dashboardButton.setAttribute('aria-pressed', String(showDashboard));

    if (showDashboard) {
      window.dispatchEvent(new Event('resize'));
    } else {
      window.requestAnimationFrame(() => map.invalidateSize({ pan: false }));
    }
  }

  function showSelectedIndicator() {
    const selectedId = indicatorSelect.value;
    dashboard.querySelectorAll('.hlv-dashboard-chart').forEach(chart => {
      chart.hidden = chart.dataset.indicator !== selectedId;
    });
    dashboard.querySelectorAll('.hlv-dashboard-panel').forEach(panel => {
      const group = groupById.get(panel.dataset.categoryGroup);
      const row = categoryData.find(item =>
        item.group_id === panel.dataset.categoryGroup &&
        item.indicator_id === selectedId
      );
      panel.querySelector('.hlv-dashboard-subtitle').textContent =
        'Urval: ' + (row ? row.age_range : group.age_range);
    });
    document.getElementById('hlv-dashboard-error').hidden = true;
    window.dispatchEvent(new Event('resize'));
  }

  function updateIndicatorOptions() {
    const topic = topicSelect.value;
    const matchingIndicators = indicators.filter(
      item => item.category === topic
    );
    indicatorSelect.replaceChildren();
    matchingIndicators.forEach(item => {
      indicatorSelect.add(new Option(item.label, item.id));
    });
    showSelectedIndicator();
  }

  function selectedRows(indicatorIds, categoryKeys) {
    return categoryData
      .filter(row =>
        indicatorIds.has(row.indicator_id) &&
        categoryKeys.has(row.group_id + '|' + row.category)
      )
      .map(row => {
        const indicator = indicatorById.get(row.indicator_id);
        const group = groupById.get(row.group_id);
        return {
          topic: indicator.category,
          indicator: indicator.label,
          categoryGroup: group.label,
          category: row.category,
          ageRange: row.age_range,
          share: row.share
        };
      });
  }

  function startDownload(rows, filename, title, errorElement) {
    if (!rows.length) {
      errorElement.textContent = 'Det finns inga rader att exportera.';
      errorElement.hidden = false;
      return false;
    }
    if (typeof window.hlvExplorerCreateXlsxBlob !== 'function') {
      errorElement.textContent = 'Excel-exporten kunde inte startas.';
      errorElement.hidden = false;
      return false;
    }

    const columns = [
      { header: 'Indikatorområde', width: 24, value: row => row.topic },
      { header: 'Indikator', width: 52, value: row => row.indicator },
      { header: 'Kategorigrupp', width: 28, value: row => row.categoryGroup },
      { header: 'Kategori', width: 48, value: row => row.category },
      { header: 'Urval', width: 16, value: row => row.ageRange },
      {
        header: 'Viktad, åldersstandardiserad andel',
        width: 20,
        numeric: true,
        value: row => row.share
      }
    ];
    const workbook = window.hlvExplorerCreateXlsxBlob(
      'Dashboard',
      title,
      columns,
      rows,
      'Andelar lagras som tal mellan 0 och 1. Tomma celler markerar saknade eller spärrade resultat.'
    );
    const link = document.createElement('a');
    const url = URL.createObjectURL(workbook);
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    errorElement.hidden = true;
    return true;
  }

  function checkedValues(selector) {
    return [...document.querySelectorAll(selector + ':checked')]
      .map(input => input.value);
  }

  function buildAdvancedIndicators() {
    const container = document.getElementById(
      'hlv-dashboard-export-indicators'
    );

    topics.forEach(topic => {
      const fieldset = document.createElement('details');
      fieldset.className = 'hlv-dashboard-export-topic';
      const legend = document.createElement('summary');
      legend.textContent = topic;
      fieldset.appendChild(legend);

      const topicIndicators = indicators.filter(
        item => item.category === topic
      );
      topicIndicators.forEach(item => {
        const label = document.createElement('label');
        label.className = 'hlv-dashboard-check';
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.className = 'hlv-dashboard-export-indicator';
        checkbox.value = item.id;
        checkbox.checked = true;
        checkbox.dataset.topic = topic;
        const text = document.createElement('span');
        text.textContent = item.label;
        label.append(checkbox, text);
        fieldset.appendChild(label);
      });
      container.appendChild(fieldset);
    });
  }

  function buildAdvancedCategories() {
    const container = document.getElementById(
      'hlv-dashboard-export-categories'
    );
    groups.forEach(group => {
      const fieldset = document.createElement('fieldset');
      fieldset.className = 'hlv-dashboard-export-category-group';
      const legend = document.createElement('legend');
      legend.textContent = group.label;
      fieldset.appendChild(legend);

      const allLabel = document.createElement('label');
      allLabel.className = 'hlv-dashboard-check';
      const allCheckbox = document.createElement('input');
      allCheckbox.type = 'checkbox';
      allCheckbox.className = 'hlv-dashboard-category-select-all';
      allCheckbox.checked = true;
      allCheckbox.dataset.group = group.id;
      const allText = document.createElement('span');
      allText.textContent = 'Markera alla kategorier';
      allLabel.append(allCheckbox, allText);
      fieldset.appendChild(allLabel);

      group.categories.forEach(category => {
        const label = document.createElement('label');
        label.className = 'hlv-dashboard-check';
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.className = 'hlv-dashboard-export-category';
        checkbox.value = category;
        checkbox.checked = true;
        checkbox.dataset.group = group.id;
        const text = document.createElement('span');
        text.textContent = category;
        label.append(checkbox, text);
        fieldset.appendChild(label);
      });
      container.appendChild(fieldset);
    });
  }

  function openAdvancedExport() {
    exportError.hidden = true;
    exportOverlay.hidden = false;
    document.getElementById('hlv-dashboard-export-close').focus();
  }

  function closeAdvancedExport(returnFocus) {
    exportOverlay.hidden = true;
    exportError.hidden = true;
    if (returnFocus) {
      document.getElementById('hlv-dashboard-advanced').focus();
    }
  }

  function drawDashboardGuideArrows() {
    if (guideOverlay.hidden) return;

    const svg = document.getElementById('hlv-dashboard-guide-arrows');
    const card = guideOverlay.querySelector('.hlv-dashboard-guide-card');
    const width = document.documentElement.clientWidth;
    const height = document.documentElement.clientHeight;
    const cardRect = card.getBoundingClientRect();
    const items = card.querySelectorAll('ol > li');
    const targets = [
      'hlv-dashboard-indicator',
      'hlv-dashboard-download',
      'hlv-dashboard-advanced'
    ];

    svg.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
    svg.replaceChildren();

    const svgElement = (name, attributes) => {
      const element = document.createElementNS(
        'http://www.w3.org/2000/svg',
        name
      );
      Object.entries(attributes).forEach(([key, value]) => {
        element.setAttribute(key, value);
      });
      return element;
    };
    const defs = svgElement('defs', {});
    const marker = svgElement('marker', {
      id: 'hlv-dashboard-guide-arrowhead',
      viewBox: '0 0 10 10',
      refX: '9',
      refY: '5',
      markerWidth: '7',
      markerHeight: '7',
      orient: 'auto'
    });
    marker.appendChild(svgElement('path', {
      d: 'M 0 0 L 10 5 L 0 10 z',
      fill: '#fff'
    }));
    defs.appendChild(marker);
    svg.appendChild(defs);

    targets.forEach((id, index) => {
      const target = document.getElementById(id);
      const rect = target.getBoundingClientRect();
      const end = {
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2
      };
      // Pilen utgår från sin egen rad i guiderutan, från den kant som
      // vetter mot målet.
      const itemRect = items[index].getBoundingClientRect();
      const itemY = itemRect.top + itemRect.height / 2;
      let start;
      if (end.x > cardRect.right) {
        start = { x: cardRect.right, y: itemY };
      } else if (end.x < cardRect.left) {
        start = { x: cardRect.left, y: itemY };
      } else {
        start = { x: end.x, y: end.y < cardRect.top ? cardRect.top : cardRect.bottom };
      }

      const line = svgElement('path', {
        d: 'M ' + start.x + ' ' + start.y + ' L ' + end.x + ' ' + end.y,
        class: 'hlv-dashboard-guide-arrow',
        'marker-end': 'url(#hlv-dashboard-guide-arrowhead)'
      });
      svg.appendChild(line);
      svg.appendChild(svgElement('circle', {
        cx: end.x,
        cy: end.y,
        r: '12',
        class: 'hlv-dashboard-guide-marker'
      }));
      const number = svgElement('text', {
        x: end.x,
        y: end.y + 4,
        class: 'hlv-dashboard-guide-number'
      });
      number.textContent = String(index + 1);
      svg.appendChild(number);
    });
  }

  function openDashboardInfo() {
    infoOverlay.hidden = false;
    document.getElementById('hlv-dashboard-info-close').focus();
  }

  function closeDashboardInfo(returnFocus) {
    infoOverlay.hidden = true;
    if (returnFocus) document.getElementById('hlv-dashboard-info').focus();
  }

  function openDashboardGuide() {
    guideOverlay.hidden = false;
    window.requestAnimationFrame(drawDashboardGuideArrows);
    document.getElementById('hlv-dashboard-guide-close').focus();
  }

  function closeDashboardGuide(returnFocus) {
    guideOverlay.hidden = true;
    if (returnFocus) document.getElementById('hlv-dashboard-guide').focus();
  }

  function keepDialogFocus(event) {
    if (event.key === 'Tab') {
      event.preventDefault();
      event.currentTarget
        .querySelector('.hlv-dashboard-dialog-close')
        .focus();
    }
  }

  mapButton.addEventListener('click', () => setMode(false));
  dashboardButton.addEventListener('click', () => setMode(true));
  topicSelect.addEventListener('change', updateIndicatorOptions);
  indicatorSelect.addEventListener('change', showSelectedIndicator);

  topics.forEach(topic => topicSelect.add(new Option(topic, topic)));
  if (topics.length) updateIndicatorOptions();

  document.getElementById('hlv-dashboard-download').addEventListener(
    'click',
    () => {
      const indicatorId = indicatorSelect.value;
      const rows = selectedRows(
        new Set([indicatorId]),
        new Set(categoryData.map(row => row.group_id + '|' + row.category))
      );
      const indicator = indicatorById.get(indicatorId);
      const filename = 'HLV_2026_Dashboard_' +
        indicatorId.replace(/[^a-zA-Z0-9_-]+/g, '_') + '.xlsx';
      startDownload(
        rows,
        filename,
        'HLV 2026 – ' + indicator.label,
        document.getElementById('hlv-dashboard-error')
      );
    }
  );

  document.getElementById('hlv-dashboard-advanced').addEventListener(
    'click',
    openAdvancedExport
  );
  document.getElementById('hlv-dashboard-info').addEventListener(
    'click',
    openDashboardInfo
  );
  document.getElementById('hlv-dashboard-info-close').addEventListener(
    'click',
    () => closeDashboardInfo(true)
  );
  document.getElementById('hlv-dashboard-guide').addEventListener(
    'click',
    openDashboardGuide
  );
  document.getElementById('hlv-dashboard-guide-close').addEventListener(
    'click',
    () => closeDashboardGuide(true)
  );
  infoOverlay.addEventListener('click', event => {
    if (event.target === infoOverlay) closeDashboardInfo(true);
  });
  guideOverlay.addEventListener('click', event => {
    if (event.target === guideOverlay) closeDashboardGuide(true);
  });
  infoOverlay.addEventListener('keydown', keepDialogFocus);
  guideOverlay.addEventListener('keydown', keepDialogFocus);
  window.addEventListener('resize', drawDashboardGuideArrows);
  dashboard.addEventListener('scroll', drawDashboardGuideArrows);
  document.getElementById('hlv-dashboard-export-close').addEventListener(
    'click',
    () => closeAdvancedExport(true)
  );
  document.getElementById('hlv-dashboard-export-cancel').addEventListener(
    'click',
    () => closeAdvancedExport(true)
  );
  exportOverlay.addEventListener('click', event => {
    if (event.target === exportOverlay) closeAdvancedExport(true);
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    if (!exportOverlay.hidden) closeAdvancedExport(true);
    else if (!infoOverlay.hidden) closeDashboardInfo(true);
    else if (!guideOverlay.hidden) closeDashboardGuide(true);
  });
  document.getElementById('hlv-dashboard-select-all-indicators')
    .addEventListener('change', event => {
      document.querySelectorAll('.hlv-dashboard-export-indicator')
        .forEach(input => {
          input.checked = event.target.checked;
        });
    });
  document.getElementById('hlv-dashboard-export-indicators')
    .addEventListener('change', event => {
      if (!event.target.matches('.hlv-dashboard-export-indicator')) return;
      document.getElementById('hlv-dashboard-select-all-indicators').checked =
        [...document.querySelectorAll('.hlv-dashboard-export-indicator')]
          .every(input => input.checked);
    });
  document.getElementById('hlv-dashboard-export-categories')
    .addEventListener('change', event => {
      if (event.target.matches('.hlv-dashboard-category-select-all')) {
        document.querySelectorAll(
          '.hlv-dashboard-export-category[data-group="' +
            event.target.dataset.group + '"]'
        ).forEach(input => {
          input.checked = event.target.checked;
        });
          event.target.indeterminate = false;
      } else if (event.target.matches('.hlv-dashboard-export-category')) {
        const group = event.target.dataset.group;
        const allInput = document.querySelector(
          '.hlv-dashboard-category-select-all[data-group="' + group + '"]'
        );
        const groupInputs = [
          ...document.querySelectorAll(
            '.hlv-dashboard-export-category[data-group="' + group + '"]'
          )
        ];
        allInput.checked = groupInputs.every(input => input.checked);
        allInput.indeterminate =
          groupInputs.some(input => input.checked) && !allInput.checked;
      }
    });
  document.getElementById('hlv-dashboard-export-create').addEventListener(
    'click',
    () => {
      const indicatorIds = new Set(
        checkedValues('.hlv-dashboard-export-indicator')
      );
      const categoryKeys = new Set(
        [...document.querySelectorAll('.hlv-dashboard-export-category:checked')]
          .map(input => input.dataset.group + '|' + input.value)
      );
      const missing = [];
      if (!indicatorIds.size) missing.push('minst en indikator');
      if (!categoryKeys.size) missing.push('minst en kategori');
      if (missing.length) {
        exportError.textContent =
          'Välj ' + missing.join(' och ') + ' innan du skapar exporten.';
        exportError.hidden = false;
        return;
      }

      const rows = selectedRows(indicatorIds, categoryKeys);
      if (startDownload(
        rows,
        'HLV_2026_Dashboard_avancerad_export.xlsx',
        'HLV 2026 – avancerad dashboardexport',
        exportError
      )) {
        closeAdvancedExport(true);
      }
    }
  );

  buildAdvancedIndicators();
  buildAdvancedCategories();
};
