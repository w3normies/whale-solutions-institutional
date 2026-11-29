(function () {
  'use strict';

  /* Sticky header shadow */
  var header = document.querySelector('[data-header]');
  var onScroll = function () {
    if (!header) return;
    header.classList.toggle('is-scrolled', window.scrollY > 8);
  };
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  /* Mobile navigation */
  var menuBtn = document.querySelector('[data-menu]');
  var nav = document.getElementById('site-nav');

  function setMenu(open) {
    if (!menuBtn || !nav) return;
    nav.classList.toggle('is-open', open);
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.querySelector('.menu-btn-label').textContent = open ? 'Close' : 'Menu';
  }

  if (menuBtn && nav) {
    menuBtn.addEventListener('click', function () {
      setMenu(menuBtn.getAttribute('aria-expanded') !== 'true');
    });

    nav.addEventListener('click', function (e) {
      if (e.target.closest('a')) setMenu(false);
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && nav.classList.contains('is-open')) {
        setMenu(false);
        menuBtn.focus();
      }
    });

    window.addEventListener('resize', function () {
      if (window.innerWidth > 860) setMenu(false);
    });
  }

  /* Diagram motion: begin the service-card loops when the cards first
     reach the viewport, so nothing runs off screen. */
  var cards = document.querySelector('.cards');
  if (cards) {
    if ('IntersectionObserver' in window) {
      var diagramObserver = new IntersectionObserver(function (entries) {
        for (var i = 0; i < entries.length; i++) {
          if (entries[i].isIntersecting) {
            cards.classList.add('is-live');
            diagramObserver.disconnect();
            return;
          }
        }
      }, { rootMargin: '0px 0px -10% 0px' });
      diagramObserver.observe(cards);
    } else {
      cards.classList.add('is-live');
    }
  }

  /* Inquiry form: inline validation, no network calls */
  var form = document.querySelector('[data-form]');
  if (!form) return;

  var status = form.querySelector('[data-status]');
  var emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  function fieldError(el) {
    var id = el.getAttribute('aria-describedby');
    return id ? document.getElementById(id.split(' ')[0]) : null;
  }

  function setError(el, message) {
    var msg = fieldError(el);
    if (message) {
      el.setAttribute('aria-invalid', 'true');
      if (msg) { msg.textContent = message; msg.hidden = false; }
    } else {
      el.removeAttribute('aria-invalid');
      if (msg) msg.hidden = true;
    }
  }

  function validate() {
    var invalid = [];

    var name = form.elements.name;
    if (!name.value.trim()) { setError(name, 'Enter your name.'); invalid.push(name); }
    else setError(name, '');

    var email = form.elements.email;
    if (!email.value.trim()) { setError(email, 'Enter your email address.'); invalid.push(email); }
    else if (!emailRe.test(email.value.trim())) { setError(email, 'Enter a valid email address.'); invalid.push(email); }
    else setError(email, '');

    var company = form.elements.company;
    if (!company.value.trim()) { setError(company, 'Enter your company name.'); invalid.push(company); }
    else setError(company, '');

    var topic = form.querySelector('input[name="topic"]:checked');
    var topicMsg = document.getElementById('topic-error');
    if (!topic) {
      topicMsg.hidden = false;
      form.querySelector('input[name="topic"]').setAttribute('aria-invalid', 'true');
      invalid.push(form.querySelector('input[name="topic"]'));
    } else {
      topicMsg.hidden = true;
      form.querySelectorAll('input[name="topic"]').forEach(function (r) { r.removeAttribute('aria-invalid'); });
    }

    var message = form.elements.message;
    if (!message.value.trim()) { setError(message, 'Tell us a little about your needs.'); invalid.push(message); }
    else setError(message, '');

    return invalid;
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();

    if (form.elements.website.value) return; // honeypot

    var invalid = validate();
    if (invalid.length) {
      status.hidden = false;
      status.dataset.tone = 'err';
      status.textContent = 'Check the highlighted fields and try again.';
      invalid[0].focus();
      return;
    }

    status.hidden = false;
    status.dataset.tone = 'ok';
    status.textContent = 'Prototype only: this form is not connected, so nothing was sent. Write to partnership@whal.es to reach the team.';
    form.reset();
  });

  form.addEventListener('input', function (e) {
    if (e.target.matches('input, textarea')) setError(e.target, '');
  });

  form.addEventListener('change', function (e) {
    if (e.target.name === 'topic') {
      document.getElementById('topic-error').hidden = true;
      form.querySelectorAll('input[name="topic"]').forEach(function (r) { r.removeAttribute('aria-invalid'); });
    }
  });
})();
