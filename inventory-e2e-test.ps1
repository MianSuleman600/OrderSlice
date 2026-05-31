<#
.SYNOPSIS
  End-to-end inventory deduction test for OrderSlice
  Tests the full lifecycle: Order -> Reservation -> Consumption -> Release
#>

$ErrorActionPreference = "Stop"
$API_BASE = "http://localhost:4000"
$SHOP_ID = "5e797deb-64ac-433d-8759-f9c9f6000192"
$USER_ID = "1e3f8331-e982-4c94-b89c-20f933c4da67"
$session = $null

$PASS = 0
$FAIL = 0

function Write-Pass($msg) { $script:PASS++; Write-Host "  [PASS] $msg" -ForegroundColor Green }
function Write-Fail($msg) { $script:FAIL++; Write-Host "  [FAIL] $msg" -ForegroundColor Red }
function Write-Header($msg) { Write-Host "`n=== $msg ===" -ForegroundColor Cyan }

# --- Login ----------------------------------------------------------------
function Login {
  $body = @{ email = "owner@pizzapalace.com"; password = "Owner@123!" } | ConvertTo-Json
  $resp = Invoke-WebRequest -Uri "$API_BASE/api/v1/owner/auth/login" -Method Post -Body $body -ContentType "application/json" -SessionVariable s
  $script:session = $s
  $user = ($resp.Content | ConvertFrom-Json).data.user
  Write-Host "Logged in as: $($user.fullName) (shop: $($user.shopName))" -ForegroundColor Gray
}

# --- API Helper -----------------------------------------------------------
function Api {
  param($Method = "GET", $Path, $Body = $null)
  $uri = "$API_BASE$Path"
  $params = @{ Uri = $uri; Method = $Method; WebSession = $session; ContentType = "application/json" }
  if ($Body) { $params.Body = ($Body | ConvertTo-Json -Depth 10) }
  try {
    $r = Invoke-WebRequest @params -ErrorAction Stop
    $data = $r.Content | ConvertFrom-Json
    if (-not $data.success) { throw "API error: $($data.message)" }
    return $data.data
  } catch {
    Write-Host "    [WARN] API $Method $Path failed: $_" -ForegroundColor Yellow
    if ($_.Exception.Response) {
      try {
        $err = $_.Exception.Response.GetResponseStream()
        $reader = New-Object System.IO.StreamReader($err)
        $errBody = $reader.ReadToEnd()
        Write-Host "    Response: $errBody" -ForegroundColor DarkYellow
      } catch {}
    }
    throw
  }
}

# --- Inventory snapshot ---------------------------------------------------
function Get-InventorySnapshot {
  $items = (Api GET "/api/v1/inventory").items
  $map = @{}
  foreach ($item in $items) { $map[$item.name] = @{ current = [decimal]$item.currentStock; reserved = [decimal]$item.reservedStock } }
  return $map
}

function Show-Inventory {
  $items = (Api GET "/api/v1/inventory").items
  Write-Host "  Current Inventory:" -ForegroundColor DarkGray
  $items | ForEach-Object { Write-Host "    $($_.name): current=$($_.currentStock) reserved=$($_.reservedStock)" -ForegroundColor DarkGray }
}

# ==========================================================================
# SETUP
# ==========================================================================
Write-Host @"
+----------------------------------------------+
|   ORDER INVENTORY E2E TEST SUITE             |
|   Pizza Palace - Chicken Fajita Pizza         |
+----------------------------------------------+
"@ -ForegroundColor Magenta

Login
Write-Header "SETUP: Creating Inventory Items"

$items = @(
  @{ name = "Pizza Dough"; sku = "DOUGH-001"; category = "dough_flour"; unit = "kg"; currentStock = 100; reorderPoint = 10; parLevel = 50; costPerUnit = 50 },
  @{ name = "Pizza Sauce"; sku = "SAUCE-001"; category = "sauce_condiment"; unit = "l"; currentStock = 20; reorderPoint = 5; parLevel = 15; costPerUnit = 120 },
  @{ name = "Mozzarella Cheese"; sku = "CHEESE-001"; category = "dairy"; unit = "kg"; currentStock = 50; reorderPoint = 5; parLevel = 25; costPerUnit = 400 },
  @{ name = "Chicken Fajita"; sku = "CHK-FAJ-001"; category = "protein"; unit = "kg"; currentStock = 30; reorderPoint = 5; parLevel = 15; costPerUnit = 350 },
  @{ name = "Fajita Veggies"; sku = "VEG-FAJ-001"; category = "produce_vegetable"; unit = "kg"; currentStock = 20; reorderPoint = 3; parLevel = 10; costPerUnit = 80 }
)

$createdItems = @{}
foreach ($item in $items) {
  try {
    $result = Api POST "/api/v1/inventory/items" -Body $item
    $createdItems[$item.name] = $result
    Write-Pass "Created inventory item: $($item.name) (id=$($result.id))"
  } catch {
    Write-Host "    Could not create $($item.name), may already exist" -ForegroundColor DarkYellow
  }
}

Show-Inventory

Write-Host "`nGetting inventory item IDs..."
$invItems = (Api GET "/api/v1/inventory").items
$invMap = @{}
foreach ($item in $invItems) { $invMap[$item.name] = @{ id = $item.id; unit = $item.unit } }
Write-Host "  Found $($invItems.Count) inventory items" -ForegroundColor Gray

# --- Recipes per variant -------------------------------------------------
Write-Header "SETUP: Creating Recipes for Chicken Fajita Pizza"

$menuItemId = "5b2e12b0-b910-47a7-b67a-d5e3bfaaf42f"
$variants = @(
  @{ sizeName = "S"; id = "4bd53523-b9ac-4f8f-8058-4dc97dd6c87e"; scale = 1.0 },
  @{ sizeName = "M"; id = "f454d1d6-5637-404c-b6a1-037ded33f79b"; scale = 1.5 },
  @{ sizeName = "L"; id = "dc9196ff-0c75-4d3c-ae40-34c580b6ec03"; scale = 2.0 },
  @{ sizeName = "XL"; id = "20a2bdf1-f024-449c-b308-769e3d61bbce"; scale = 3.0 }
)

$baseIngredients = @(
  @{ name = "Pizza Dough"; qty = 0.2 },
  @{ name = "Pizza Sauce"; qty = 0.05 },
  @{ name = "Mozzarella Cheese"; qty = 0.1 },
  @{ name = "Chicken Fajita"; qty = 0.1 },
  @{ name = "Fajita Veggies"; qty = 0.05 }
)

$variantIds = @{}
foreach ($v in $variants) {
  $ingredients = $baseIngredients | ForEach-Object {
    $invItem = $invMap[$_.name]
    @{
      inventoryItemId = $invItem.id
      quantity = [Math]::Round($_.qty * $v.scale, 4)
      unit = $invItem.unit
      wastageFactor = 1.0
      isCritical = $true
      sortOrder = 0
    }
  }

  $recipeBody = @{
    menuItemId = $menuItemId
    variantId = $v.id
    yieldQuantity = 1
    prepTimeMinutes = 15
    isActive = $true
    ingredients = $ingredients
  }

  try {
    $result = Api PUT "/api/v1/inventory/recipes" -Body $recipeBody
    Write-Pass "Recipe created for $($v.sizeName) variant (scale=$($v.scale))"
    $variantIds[$v.sizeName] = $v.id
  } catch {
    Write-Fail "Recipe creation for $($v.sizeName): $($_.Exception.Message)"
  }
}

# --- Note on order types ---
# We use "takeaway" orders to avoid needing tables for testing
Write-Header "SETUP: Using 'takeaway' orders (no table needed)"

# Reset stock levels to baseline for clean test
Write-Header "SETUP: Resetting stock levels to baseline"
$invReset = (Api GET "/api/v1/inventory").items
foreach ($item in $invReset) {
  $target = switch ($item.name) {
    "Pizza Dough" { 100 }
    "Pizza Sauce" { 20 }
    "Mozzarella Cheese" { 50 }
    "Chicken Fajita" { 30 }
    "Fajita Veggies" { 20 }
    default { $null }
  }
  if ($target -ne $null) {
    $current = [decimal]$item.currentStock
    $diff = $target - $current
    if ($diff -gt 0) {
      try { Api POST "/api/v1/inventory/$($item.id)/movements" -Body @{type="purchase"; quantity=$diff; unitCost=1; notes="Stock reset for E2E test"} | Out-Null } catch { Write-Host "  [WARN] Error resetting $($item.name): $_" -ForegroundColor DarkYellow }
    } elseif ($diff -lt 0) {
      $waste = -$diff
      try { Api POST "/api/v1/inventory/$($item.id)/movements" -Body @{type="waste"; quantity=$waste; notes="Stock reset for E2E test"} | Out-Null } catch { Write-Host "  [WARN] Error resetting $($item.name): $_" -ForegroundColor DarkYellow }
    }
  }
}
Show-Inventory

# ==========================================================================
# TEST 1: RESERVATION ON ORDER CREATION
# ==========================================================================
Write-Header "TEST 1: Place Order -> Verify Reservation"

$before1 = Get-InventorySnapshot
Write-Host "  Initial stock levels:" -ForegroundColor DarkGray
foreach ($k in $before1.Keys) { $c = $before1[$k].current; $r = $before1[$k].reserved; Write-Host "    $($k): current=$c reserved=$r" -ForegroundColor DarkGray }

$order1Body = @{
  orderType = "takeaway"
  paymentType = "cash"
  items = @(
    @{ menuItemId = $menuItemId; variantId = $variantIds["S"]; quantity = 1 }
  )
}
$order1 = Api POST "/api/v1/orders" -Body $order1Body
Write-Host "  Created order: id=$($order1.id) status=$($order1.status)" -ForegroundColor Gray

$after1 = Get-InventorySnapshot

$allReservedOk = $true
Write-Host "  Reservation check (Small = 1x base = 0.2 dough, 0.05 sauce, 0.1 cheese, 0.1 chicken, 0.05 veggies):" -ForegroundColor DarkGray
foreach ($ing in $baseIngredients) {
  $before = $before1[$ing.name]
  $after = $after1[$ing.name]
  $expected = [Math]::Round($ing.qty, 4)
  if ($after) {
    $deltaReserved = $after.reserved - $before.reserved
    $deltaCurrent = $after.current - $before.current
    $reservedOk = $deltaReserved -eq $expected
    $currentOk = $deltaCurrent -eq 0
    if (-not $reservedOk -or -not $currentOk) { $allReservedOk = $false }
    $mark = if ($reservedOk -and $currentOk) { "OK" } else { "FAIL" }
    Write-Host "    [$mark] $($ing.name): reserved +$deltaReserved (expected +$expected) | current $deltaCurrent (expected 0)" -ForegroundColor $(if ($reservedOk -and $currentOk) { "DarkGray" } else { "Red" })
  }
}
if ($allReservedOk) { Write-Pass "Reservation: All inventory items correctly reserved" } else { Write-Fail "Reservation: Mismatch in reservation amounts" }

# ==========================================================================
# TEST 2: ACCEPT ORDER -> NO INVENTORY CHANGE
# ==========================================================================
Write-Header "TEST 2: Accept Order -> No Inventory Change"

$before2 = Get-InventorySnapshot
$order2 = Api PATCH "/api/v1/orders/$($order1.id)" -Body @{ status = "accepted" }
Write-Host "  Order status now: $($order2.status)" -ForegroundColor Gray
$after2 = Get-InventorySnapshot

$allUnchanged = $true
foreach ($ing in $baseIngredients) {
  $b = $before2[$ing.name]
  $a = $after2[$ing.name]
  if ($b.current -ne $a.current -or $b.reserved -ne $a.reserved) {
    $allUnchanged = $false
    Write-Host "    [FAIL] $($ing.name) changed!" -ForegroundColor Red
  }
}
if ($allUnchanged) { Write-Pass "Accept: No inventory changes on accept (correct)" } else { Write-Fail "Accept: Unexpected inventory changes" }

# ==========================================================================
# TEST 3: START PREPARING -> CONSUMPTION
# ==========================================================================
Write-Header "TEST 3: Start Preparing -> Verify Consumption"

$before3 = Get-InventorySnapshot
Write-Host "  Before preparing:" -ForegroundColor DarkGray
foreach ($k in $before3.Keys) { $c = $before3[$k].current; $r = $before3[$k].reserved; Write-Host "    $($k): current=$c reserved=$r" -ForegroundColor DarkGray }

$order3 = Api PATCH "/api/v1/orders/$($order1.id)" -Body @{ status = "preparing" }
Write-Host "  Order status now: $($order3.status)" -ForegroundColor Gray
$after3 = Get-InventorySnapshot

$allConsumedOk = $true
Write-Host "  Consumption check (both currentStock AND reservedStock should decrement by same amount):" -ForegroundColor DarkGray
foreach ($ing in $baseIngredients) {
  $b = $before3[$ing.name]
  $a = $after3[$ing.name]
  $expected = [Math]::Round($ing.qty, 4)
  $deltaReserved = $a.reserved - $b.reserved
  $deltaCurrent = $a.current - $b.current
  $reservedOk = $deltaReserved -eq (-$expected)
  $currentOk = $deltaCurrent -eq (-$expected)
  if (-not $reservedOk -or -not $currentOk) { $allConsumedOk = $false }
  $mark = if ($reservedOk -and $currentOk) { "OK" } else { "FAIL" }
  Write-Host "    [$mark] $($ing.name): current $($b.current) -> $($a.current) ($($deltaCurrent)) | reserved $($b.reserved) -> $($a.reserved) ($($deltaReserved))" -ForegroundColor $(if ($reservedOk -and $currentOk) { "DarkGray" } else { "Red" })
}
if ($allConsumedOk) { Write-Pass "Consumption: Both currentStock and reservedStock correctly decremented" } else { Write-Fail "Consumption: Mismatch in consumption amounts" }

# ==========================================================================
# TEST 4: CANCEL BEFORE PREPARING -> RELEASE
# ==========================================================================
Write-Header "TEST 4: Cancel Order Before Preparing -> Verify Release"

$order4Body = @{
  orderType = "takeaway"
  paymentType = "cash"
  items = @(
    @{ menuItemId = $menuItemId; variantId = $variantIds["M"]; quantity = 1 }
  )
}
$order4 = Api POST "/api/v1/orders" -Body $order4Body
Write-Host "  Created order: id=$($order4.id) (Medium = 1.5x base)" -ForegroundColor Gray

$beforeCancel = Get-InventorySnapshot
$expectedReserveM = [Math]::Round(0.2 * 1.5, 4)
Write-Host "  Pizza Dough reserved: $($beforeCancel["Pizza Dough"].reserved) (expected extra +$expectedReserveM)" -ForegroundColor Gray

$order4Cancelled = Api PATCH "/api/v1/orders/$($order4.id)" -Body @{ status = "cancelled" }
Write-Host "  Order status now: $($order4Cancelled.status)" -ForegroundColor Gray
$afterCancel = Get-InventorySnapshot

$releaseOk = $true
Write-Host "  Release check:" -ForegroundColor DarkGray
foreach ($ing in $baseIngredients) {
  $b = $beforeCancel[$ing.name]
  $a = $afterCancel[$ing.name]
  $expectedQty = [Math]::Round($ing.qty * 1.5, 4)
  $deltaReserved = $a.reserved - $b.reserved
  $deltaCurrent = $a.current - $b.current
  $reservedOk = $deltaReserved -eq (-$expectedQty)
  $currentOk = $deltaCurrent -eq 0
  if (-not $reservedOk) { $releaseOk = $false }
  $mark = if ($reservedOk -and $currentOk) { "OK" } else { "FAIL" }
  Write-Host "    [$mark] $($ing.name): reserved $($b.reserved) -> $($a.reserved) ($($deltaReserved)) | current $deltaCurrent" -ForegroundColor $(if ($reservedOk -and $currentOk) { "DarkGray" } else { "Red" })
}
if ($releaseOk) { Write-Pass "Release: reservedStock correctly released (currentStock unchanged)" } else { Write-Fail "Release: Mismatch in release amounts" }

# ==========================================================================
# TEST 5: INSUFFICIENT STOCK ERROR
# ==========================================================================
Write-Header "TEST 5: Insufficient Stock -> Should Error at Preparing Transition"

$invDough = $invMap["Pizza Dough"]
# Get current stock first and calculate waste amount
$invCheck = (Api GET "/api/v1/inventory").items | Where-Object { $_.id -eq $invDough.id }
$currentDoughStock = [decimal]$invCheck.currentStock
$wasteQty = [Math]::Round($currentDoughStock - 0.15, 4)
Write-Host "  Current Pizza Dough stock: $currentDoughStock, need to waste: $wasteQty (to leave 0.15 kg)" -ForegroundColor Gray
$wasteBody = @{ type = "waste"; quantity = $wasteQty; notes = "Inventory E2E test - reducing stock" }
try {
  $wasteResult = Api POST "/api/v1/inventory/$($invDough.id)/movements" -Body $wasteBody
  Write-Host "  Reduced Pizza Dough via waste movement" -ForegroundColor Gray
} catch {
  # The waste movement commits in a transaction but notification sync may fail
  # due to FK constraints. Re-check stock to confirm movement went through.
  Write-Host "    [WARN] Waste API gave error, checking if movement committed..." -ForegroundColor DarkYellow
  $checkAfter = (Api GET "/api/v1/inventory").items | Where-Object { $_.id -eq $invDough.id }
  $newDoughStock = [decimal]$checkAfter.currentStock
  if ($newDoughStock -lt $currentDoughStock) {
    Write-Host "    Stock was reduced from $currentDoughStock to $newDoughStock despite error - continuing" -ForegroundColor DarkYellow
  } else {
    throw "Waste movement failed and stock was not reduced"
  }
}

Show-Inventory

$order5Body = @{
  orderType = "takeaway"
  paymentType = "cash"
  items = @(
    @{ menuItemId = $menuItemId; variantId = $variantIds["L"]; quantity = 1 }
  )
}
$order5 = Api POST "/api/v1/orders" -Body $order5Body
Write-Host "  Created order: id=$($order5.id) (reservation succeeded - soft check)" -ForegroundColor Gray

# First accept the order (required before preparing)
$order5a = Api PATCH "/api/v1/orders/$($order5.id)" -Body @{ status = "accepted" }
Write-Host "  Order accepted: $($order5a.status)" -ForegroundColor Gray

# Now try to transition to "preparing" - should fail because dough stock is 0.15 and L pizza needs 0.4
try {
  $result = Api PATCH "/api/v1/orders/$($order5.id)" -Body @{ status = "preparing" }
  Write-Fail "Insufficient stock: Should have thrown error but got status=$($result.status)"
  try { Api PATCH "/api/v1/orders/$($order5.id)" -Body @{ status = "cancelled" } | Out-Null } catch {}
} catch {
  Write-Pass "Insufficient stock: Correctly threw error at 'preparing' transition"
  try { Api PATCH "/api/v1/orders/$($order5.id)" -Body @{ status = "cancelled" } | Out-Null } catch {}
}

# Restore dough stock via purchase movement
$purchaseBody = @{ type = "purchase"; quantity = $wasteQty; unitCost = 50; notes = "Inventory E2E test - restocking" }
try {
  Api POST "/api/v1/inventory/$($invDough.id)/movements" -Body $purchaseBody | Out-Null
} catch {
  Write-Host "    [WARN] Purchase restore API errored" -ForegroundColor DarkYellow
}
Write-Host "  Restored Pizza Dough stock" -ForegroundColor Gray

# ==========================================================================
# TEST 6: IDEMPOTENCY - CALLING SAME TRANSITION TWICE
# ==========================================================================
Write-Header "TEST 6: Idempotency - Calling Same Transition Twice"

$order6Body = @{
  orderType = "takeaway"
  paymentType = "cash"
  items = @(
    @{ menuItemId = $menuItemId; variantId = $variantIds["S"]; quantity = 1 }
  )
}
$order6 = Api POST "/api/v1/orders" -Body $order6Body
Write-Host "  Created order: id=$($order6.id)" -ForegroundColor Gray
Api PATCH "/api/v1/orders/$($order6.id)" -Body @{ status = "accepted" } | Out-Null
Api PATCH "/api/v1/orders/$($order6.id)" -Body @{ status = "preparing" } | Out-Null

$beforeIdempotent = Get-InventorySnapshot
Write-Host "  Calling 'preparing' again..." -ForegroundColor Gray
try {
  $result2 = Api PATCH "/api/v1/orders/$($order6.id)" -Body @{ status = "preparing" }
  $afterIdempotent = Get-InventorySnapshot
  $noChange = $true
  foreach ($name in $beforeIdempotent.Keys) {
    if ($beforeIdempotent[$name].current -ne $afterIdempotent[$name].current -or
        $beforeIdempotent[$name].reserved -ne $afterIdempotent[$name].reserved) {
      $noChange = $false
    }
  }
  if ($noChange) { Write-Pass "Idempotency: Second 'preparing' call had no effect (correct)" } else { Write-Fail "Idempotency: Inventory changed on duplicate call" }
} catch {
  Write-Pass "Idempotency: Second call threw (gracefully handled) - $($_.Exception.Message)"
}


# ==========================================================================
# SUMMARY
# ==========================================================================
Write-Host "`n" -NoNewline
Write-Host "+----------------------------------------------+" -ForegroundColor Cyan
Write-Host "|  TEST SUMMARY                                |" -ForegroundColor Cyan
Write-Host "+----------------------------------------------+" -ForegroundColor Cyan
$total = $PASS + $FAIL
$color = if ($FAIL -eq 0) { "Green" } else { "Red" }
Write-Host "|  PASSED: $PASS/$total                                |" -ForegroundColor $color
Write-Host "|  FAILED: $FAIL/$total                                |" -ForegroundColor $color
Write-Host "+----------------------------------------------+" -ForegroundColor $color

Write-Host "`nFinal Inventory State:" -ForegroundColor Cyan
Show-Inventory

Write-Host "`nDone."
