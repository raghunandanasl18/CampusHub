export function Footer() {
  return (
    <footer className="bg-brand-navy text-white/80 text-xs py-4 mt-auto">
      <div className="container mx-auto max-w-7xl px-4 text-center space-y-1">
        <p className="font-medium text-white/90">BMS Institute of Technology &amp; Management</p>
        <p>Doddaballapur Main Road, Avalahalli, Yelahanka, Bengaluru - 560119</p>
        <p className="text-white/50 pt-1">&copy; {new Date().getFullYear()} CampusHub. For internal use only.</p>
      </div>
    </footer>
  );
}
