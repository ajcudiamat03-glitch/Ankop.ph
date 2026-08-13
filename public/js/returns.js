// public/js/returns.js
// Ankop Returns & Product Review Logic (100% Offline LocalStorage)

let SELECTED_RATING = 5;

const urlParams = new URLSearchParams(window.location.search);
const orderId = urlParams.get('orderId');
const productId = urlParams.get('productId');
const actionType = urlParams.get('type') || 'review';

document.addEventListener('DOMContentLoaded', () => {
  const pageTitle = document.getElementById('page-title');
  const reviewSec = document.getElementById('review-section');
  const returnSec = document.getElementById('return-section');
  const submitBtn = document.getElementById('submit-btn');

  if (actionType === 'return') {
    if (pageTitle) pageTitle.textContent = '🔄 Request Return / Refund';
    if (reviewSec) reviewSec.style.display = 'none';
    if (returnSec) returnSec.style.display = 'block';
    if (submitBtn) submitBtn.textContent = 'Submit Return Request';
  } else {
    if (pageTitle) pageTitle.textContent = '⭐ Rate & Review Purchase';
    if (reviewSec) reviewSec.style.display = 'block';
    if (returnSec) returnSec.style.display = 'none';
    if (submitBtn) submitBtn.textContent = 'Submit Review';

    // Interactive star rating picker
    const stars = document.querySelectorAll('#star-picker span');
    stars.forEach((star, idx) => {
      star.addEventListener('click', () => {
        SELECTED_RATING = idx + 1;
        stars.forEach((s, sIdx) => {
          if (sIdx <= idx) s.classList.add('active');
          else s.classList.remove('active');
        });
      });
    });
  }
});

const actionForm = document.getElementById('action-form');
if (actionForm) {
  actionForm.addEventListener('submit', (e) => {
    e.preventDefault();

    if (actionType === 'return') {
      const reason = document.getElementById('return-reason').value;
      try {
        const data = AnkopStorage.requestReturn(orderId, reason);
        if (!data.ok) {
          Swal.fire('Error', data.message || 'Could not process return.', 'error');
          return;
        }
        Swal.fire({
          icon: 'success',
          title: 'Return Requested',
          text: 'Your return request has been submitted for seller review.',
          timer: 1500,
          showConfirmButton: false
        }).then(() => {
          window.location.href = `order-tracking.html?id=${orderId}`;
        });
      } catch (err) {
        Swal.fire('Error', 'Request failed.', 'error');
      }
    } else {
      const comment = document.getElementById('review-comment').value.trim();
      try {
        const data = AnkopStorage.submitReview(orderId, productId, SELECTED_RATING, comment);
        if (!data.ok) {
          Swal.fire('Error', data.message || 'Could not submit review.', 'error');
          return;
        }
        Swal.fire({
          icon: 'success',
          title: 'Review Published!',
          text: 'Thank you for rating your local purchase.',
          timer: 1500,
          showConfirmButton: false
        }).then(() => {
          window.location.href = `order-tracking.html?id=${orderId}`;
        });
      } catch (err) {
        Swal.fire('Error', 'Submission failed.', 'error');
      }
    }
  });
}
