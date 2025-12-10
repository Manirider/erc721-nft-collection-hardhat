const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("NftCollection", function () {
  const NAME = "MyNFTCollection";
  const SYMBOL = "MYNFT";
  const MAX_SUPPLY = 5;
  const BASE_URI = "https://example.com/metadata/";

  let owner, addr1, addr2, others;
  let NftCollection, nft;

beforeEach(async function () {
  [owner, addr1, addr2, ...others] = await ethers.getSigners();
  NftCollection = await ethers.getContractFactory("NftCollection");
  nft = await NftCollection.deploy(NAME, SYMBOL, MAX_SUPPLY, BASE_URI);
  await nft.waitForDeployment(); // ethers v6 way
});


  // ---------- Config ----------

  it("has correct initial configuration", async function () {
    expect(await nft.name()).to.equal(NAME);
    expect(await nft.symbol()).to.equal(SYMBOL);
    expect(await nft.maxSupply()).to.equal(MAX_SUPPLY);
    expect(await nft.totalSupply()).to.equal(0);
    expect(await nft.baseURI()).to.equal(BASE_URI);
  });

  it("reverts if maxSupply is zero", async function () {
    await expect(
      NftCollection.deploy(NAME, SYMBOL, 0, BASE_URI)
    ).to.be.revertedWith("Max supply must be > 0");
  });

  // ---------- Minting ----------

  it("owner can mint and balances update", async function () {
    const tokenId = 1;

    await expect(nft.safeMint(owner.address, tokenId))
      .to.emit(nft, "Transfer")
      .withArgs(ethers.ZeroAddress, owner.address, tokenId);

    expect(await nft.totalSupply()).to.equal(1);
    expect(await nft.balanceOf(owner.address)).to.equal(1);
    expect(await nft.ownerOf(tokenId)).to.equal(owner.address);
  });

it("non-owner cannot mint", async function () {
  await expect(
    nft.connect(addr1).safeMint(addr1.address, 1)
  ).to.be.revertedWith("Ownable: caller is not the owner");
});


  it("cannot mint to zero address", async function () {
    await expect(
      nft.safeMint(ethers.ZeroAddress, 1)
    ).to.be.revertedWith("Mint to zero address");
  });

  it("cannot mint with tokenId out of range", async function () {
    await expect(
      nft.safeMint(owner.address, 0)
    ).to.be.revertedWith("TokenId out of range");

    await expect(
      nft.safeMint(owner.address, MAX_SUPPLY + 1)
    ).to.be.revertedWith("TokenId out of range");
  });

  it("cannot mint beyond max supply", async function () {
    for (let i = 1; i <= MAX_SUPPLY; i++) {
      await nft.safeMint(owner.address, i);
    }

    expect(await nft.totalSupply()).to.equal(MAX_SUPPLY);

    await expect(
      nft.safeMint(owner.address, MAX_SUPPLY)
    ).to.be.revertedWith("Token already minted");

    await expect(
      nft.safeMint(owner.address, MAX_SUPPLY + 1)
    ).to.be.revertedWith("TokenId out of range");
  });

  it("respect pause/unpause minting", async function () {
    await nft.pauseMint();
    await expect(
      nft.safeMint(owner.address, 1)
    ).to.be.revertedWith("Pausable: paused");

    await nft.unpauseMint();
    await nft.safeMint(owner.address, 1);
    expect(await nft.totalSupply()).to.equal(1);
  });

  // ---------- Transfers ----------

  it("owner can transfer a token", async function () {
    const tokenId = 1;
    await nft.safeMint(owner.address, tokenId);

    await expect(
      nft.transferFrom(owner.address, addr1.address, tokenId)
    )
      .to.emit(nft, "Transfer")
      .withArgs(owner.address, addr1.address, tokenId);

    expect(await nft.ownerOf(tokenId)).to.equal(addr1.address);
    expect(await nft.balanceOf(owner.address)).to.equal(0);
    expect(await nft.balanceOf(addr1.address)).to.equal(1);
  });

  it("non-owner cannot transfer without approval", async function () {
    const tokenId = 1;
    await nft.safeMint(owner.address, tokenId);

    await expect(
      nft.connect(addr1).transferFrom(owner.address, addr1.address, tokenId)
    ).to.be.revertedWith("ERC721: caller is not token owner or approved");
  });

  it("cannot transfer nonexistent token", async function () {
    await expect(
      nft.transferFrom(owner.address, addr1.address, 999)
    ).to.be.revertedWith("ERC721: invalid token ID");
  });

  it("cannot transfer to zero address", async function () {
    const tokenId = 1;
    await nft.safeMint(owner.address, tokenId);

    await expect(
      nft.transferFrom(owner.address, ethers.ZeroAddress, tokenId)
    ).to.be.revertedWith("ERC721: transfer to the zero address");
  });

  // ---------- Approvals ----------

  it("owner can approve another for specific token", async function () {
    const tokenId = 1;
    await nft.safeMint(owner.address, tokenId);

    await expect(nft.approve(addr1.address, tokenId))
      .to.emit(nft, "Approval")
      .withArgs(owner.address, addr1.address, tokenId);

    expect(await nft.getApproved(tokenId)).to.equal(addr1.address);

    await nft.connect(addr1).transferFrom(owner.address, addr2.address, tokenId);
    expect(await nft.ownerOf(tokenId)).to.equal(addr2.address);
  });

  it("repeated approvals and revoke work", async function () {
    const tokenId = 1;
    await nft.safeMint(owner.address, tokenId);

    await nft.approve(addr1.address, tokenId);
    expect(await nft.getApproved(tokenId)).to.equal(addr1.address);

    await nft.approve(addr2.address, tokenId);
    expect(await nft.getApproved(tokenId)).to.equal(addr2.address);

    await nft.approve(ethers.ZeroAddress, tokenId);
    expect(await nft.getApproved(tokenId)).to.equal(ethers.ZeroAddress);
  });

  it("operator approvals can move multiple tokens", async function () {
    await nft.safeMint(owner.address, 1);
    await nft.safeMint(owner.address, 2);

    await expect(
      nft.setApprovalForAll(addr1.address, true)
    )
      .to.emit(nft, "ApprovalForAll")
      .withArgs(owner.address, addr1.address, true);

    expect(await nft.isApprovedForAll(owner.address, addr1.address)).to.equal(true);

    await nft.connect(addr1).transferFrom(owner.address, addr2.address, 1);
    await nft.connect(addr1).transferFrom(owner.address, addr2.address, 2);

    expect(await nft.balanceOf(addr2.address)).to.equal(2);
  });

  // ---------- Metadata ----------

  it("tokenURI is baseURI + tokenId", async function () {
    const tokenId = 3;
    await nft.safeMint(owner.address, tokenId);

    const uri = await nft.tokenURI(tokenId);
    expect(uri).to.equal(`${BASE_URI}${tokenId}`);
  });

  it("tokenURI reverts for nonexistent token", async function () {
    await expect(nft.tokenURI(999)).to.be.revertedWith(
      "URI query for nonexistent token"
    );
  });

  // ---------- Burning ----------

  it("owner can burn and supply updates", async function () {
    const tokenId = 1;
    await nft.safeMint(owner.address, tokenId);

    expect(await nft.totalSupply()).to.equal(1);

    await expect(nft.burn(tokenId))
      .to.emit(nft, "Transfer")
      .withArgs(owner.address, ethers.ZeroAddress, tokenId);

    expect(await nft.totalSupply()).to.equal(0);
    await expect(nft.ownerOf(tokenId)).to.be.revertedWith(
      "ERC721: invalid token ID"
    );
  });

  it("approved address can burn", async function () {
    const tokenId = 1;
    await nft.safeMint(owner.address, tokenId);

    await nft.approve(addr1.address, tokenId);
    await nft.connect(addr1).burn(tokenId);

    expect(await nft.totalSupply()).to.equal(0);
  });

  it("non-owner / non-approved cannot burn", async function () {
    const tokenId = 1;
    await nft.safeMint(owner.address, tokenId);

    await expect(
      nft.connect(addr1).burn(tokenId)
    ).to.be.revertedWith("Not owner nor approved");
  });

  // ---------- Gas bound test ----------

  it("mint + transfer stays under a rough gas bound", async function () {
    const tokenId = 1;

    const mintTx = await nft.safeMint(owner.address, tokenId);
    const mintRcpt = await mintTx.wait();
    const mintGas = mintRcpt.gasUsed;

    const transferTx = await nft.transferFrom(
      owner.address,
      addr1.address,
      tokenId
    );
    const transferRcpt = await transferTx.wait();
    const transferGas = transferRcpt.gasUsed;

    const totalGas = mintGas + transferGas;

    // Just a rough sanity check; adjust if needed
    expect(totalGas).to.be.lessThan(300000n);
  });
});
