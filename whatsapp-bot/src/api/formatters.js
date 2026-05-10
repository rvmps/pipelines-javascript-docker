function fmtDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toUTCString().replace(' GMT', ' UTC');
}

function fmtMinutes(mins) {
  if (mins == null) return '—';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h}h ${m}m`;
}

function formatAircraftList(page) {
  const items = page.content || [];
  if (!items.length) return 'No aircraft found.';
  return items.map((a, i) => `${i + 1}. *${a.registration}* — ${a.manufacturer} ${a.model} (${a.aircraftType})`).join('\n');
}

function formatBookingList(page) {
  const items = page.content || [];
  if (!items.length) return 'No bookings found.';
  return items
    .map(
      (b) =>
        `📅 *#${b.id}* ${b.aircraftRegistration || ''}
  Type: ${b.flightType} | Status: ${b.status}
  From: ${fmtDate(b.startDatetime)}
  To:   ${fmtDate(b.endDatetime)}`
    )
    .join('\n\n');
}

function formatBookingCreated(booking) {
  return `✅ Booking *#${booking.id}* created!
Aircraft: ${booking.aircraftRegistration}
Status: ${booking.status}
Start: ${fmtDate(booking.startDatetime)}
End:   ${fmtDate(booking.endDatetime)}`;
}

function formatFlightList(page) {
  const items = page.content || [];
  if (!items.length) return 'No flights found.';
  return items
    .map(
      (f) =>
        `✈️ *${f.aircraftRegistration || ''}* ${f.departureAerodrome || '?'} → ${f.arrivalAerodrome || '?'}
  Takeoff: ${fmtDate(f.takeoff)}
  Flight time: ${fmtMinutes(f.flightTimeMinutes)}`
    )
    .join('\n\n');
}

function formatFlightCreated(flight) {
  return `✅ Flight logged!
Aircraft: ${flight.aircraftRegistration || flight.aircraftUuid}
Route: ${flight.departureAerodrome} → ${flight.arrivalAerodrome}
Flight time: ${fmtMinutes(flight.flightTimeMinutes)}`;
}

function formatMaintenanceList(page) {
  const items = page.content || [];
  if (!items.length) return '✅ No WARNING or OVERDUE maintenance tasks.';
  return items
    .map(
      (t) =>
        `🔧 *${t.name}* [${t.status}]
  Aircraft: ${t.registration || t.aircraftUuid}
  Type: ${t.maintenanceTaskType}
  Due: ${fmtDate(t.nextDueDate)}`
    )
    .join('\n\n');
}

function formatDocumentList(page) {
  const items = page.content || [];
  if (!items.length) return '✅ No expired or expiring documents.';
  return items
    .map(
      (d) =>
        `📄 *${d.documentType?.name || d.documentTypeUuid}*
  Relation: ${d.relation}
  Expires: ${fmtDate(d.expirationDate)}
  Status: ${d.status}${d.expired ? ' ⚠️ EXPIRED' : ''}`
    )
    .join('\n\n');
}

module.exports = {
  formatAircraftList,
  formatBookingList,
  formatBookingCreated,
  formatFlightList,
  formatFlightCreated,
  formatMaintenanceList,
  formatDocumentList,
};
